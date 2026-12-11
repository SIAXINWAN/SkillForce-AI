<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApplicationApplyRequest;
use App\Http\Requests\ResumeUploadRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\JobVacancy;
use App\Services\NotificationService;
use App\Services\ResumeFile;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ApplicationController extends Controller
{
    private const SKILLCAM_POLICY_VERSION = 'skillcam-ai-v1.0-2026-12-08';

    // POST /student/jobs/{id}/apply (JSON, or multipart when a resume is attached)
    public function store(ApplicationApplyRequest $request, string $id): JsonResponse
    {
        $job = JobVacancy::open()->findOrFail($id);

        $existingApplication = Application::where('job_vacancy_id', $job->id)
            ->where('student_id', $request->user()->id)
            ->first();

        if ($existingApplication?->status === 'withdrawn') {
            $existingApplication->update([
                'status' => 'pending',
                'cover_note' => $request->validated('cover_note'),
            ]);
            $application = $existingApplication->fresh();
        } else {
            try {
                $application = Application::create([
                    'job_vacancy_id' => $job->id,
                    'student_id' => $request->user()->id,
                    'status' => 'pending',
                    'cover_note' => $request->validated('cover_note'),
                ]);
            } catch (UniqueConstraintViolationException) {
                return $this->error('You have already applied for this job.', 422);
            }
        }

        if ($file = $request->file('resume')) {
            $this->saveResume($application, $file);
        }

        NotificationService::notifyCompanyNewApplication($application);

        return $this->success($this->transform($application), 'Application submitted', 201);
    }

    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->applications()->with(['jobVacancy.company.companyProfile']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->whereHas('jobVacancy', function ($jobQuery) use ($search) {
                $jobQuery->where('title', 'like', "%{$search}%")
                    ->orWhereHas('company', function ($companyQuery) use ($search) {
                        $companyQuery->where('name', 'like', "%{$search}%")
                            ->orWhereHas('companyProfile', fn ($profileQuery) => $profileQuery->where('company_name', 'like', "%{$search}%"));
                    });
            });
        }

        $statusCounts = (clone $query)
            ->selectRaw("
                CASE
                    WHEN applications.status = 'hold_kiv' THEN 'pending'
                    ELSE applications.status
                END AS display_status,
                COUNT(*) AS aggregate
            ")
            ->groupBy('display_status')
            ->pluck('aggregate', 'display_status')
            ->map(fn ($count) => (int) $count)
            ->all();

        if ($status = $request->query('status')) {
            // "hold_kiv" is internal: students see it as pending and cannot filter by it
            $statuses = match ($status) {
                'pending' => ['pending', 'hold_kiv'],
                'hold_kiv' => [],
                default => [$status],
            };
            $query->whereIn('status', $statuses);
        }

        return $this->paginated(
            $query->latest('id')->paginate(10),
            ApplicationResource::class,
            'OK',
            ['status_counts' => $statusCounts]
        );
    }

    public function show(Request $request, string $id): JsonResponse
    {
        // Query through the logged-in student so other students' applications return 404
        $application = $request->user()->applications()->findOrFail($id);

        return $this->success($this->transform($application));
    }

    public function recordSkillCamConsent(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'policy_version' => ['required', 'in:'.self::SKILLCAM_POLICY_VERSION],
        ]);
        $application = $request->user()->applications()->with('jobVacancy.assessmentModules')->findOrFail($id);

        if (! in_array($application->status, ['pending', 'hold_kiv'], true) || $application->isClosingDatePassed()) {
            return $this->error('Consent cannot be recorded because this application is no longer accepting assessments.', 422);
        }
        if ($application->jobVacancy?->assessmentModules->isEmpty()) {
            return $this->error('This job does not require a SkillCam assessment.', 422);
        }

        // Consent belongs to the student account, not an individual application.
        $student = $request->user();
        if ($student->skillcam_consent_version !== $data['policy_version'] || ! $student->skillcam_consent_at) {
            $student->forceFill([
                'skillcam_consent_at' => now(),
                'skillcam_consent_version' => $data['policy_version'],
            ])->save();
        }

        return $this->success([
            'skillcam_consent_at' => $student->skillcam_consent_at->toISOString(),
            'skillcam_consent_version' => $student->skillcam_consent_version,
        ], 'SkillCam assessment consent recorded');
    }

    public function withdraw(Request $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()->with('jobVacancy')->findOrFail($id);

        if (! in_array($application->status, ['pending', 'hold_kiv'], true)) {
            return $this->error('This application can no longer be withdrawn.', 422);
        }
        $previousStatus = $application->status;
        DB::transaction(function () use ($application, $previousStatus, $request) {
            $application->update([
                'status' => 'withdrawn',
            ]);
            $application->events()->create([
                'type' => 'application_withdrawn',
                'from_status' => $previousStatus,
                'to_status' => 'withdrawn',
                'title' => 'Application Withdrawn by Candidate',
                'message' => "{$application->student?->name} withdrew their application for {$application->jobVacancy?->title}.",
                'notify_company' => true,
                'notify_student' => true,
                'changed_by' => $request->user()->id,
            ]);
        });

        return $this->success($this->transform($application), 'Application withdrawn');
    }

    // POST /student/applications/{id}/resume (add or replace, only while the application is under review)
    public function uploadResume(ResumeUploadRequest $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()->findOrFail($id);

        if (! in_array($application->status, ['pending', 'hold_kiv'], true)) {
            return $this->error('The resume can only be changed while your application is under review.', 422);
        }

        $oldPath = $application->resume_path;
        $this->saveResume($application, $request->file('resume'));

        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        NotificationService::notifyCompanyResumeUploaded($application);

        return $this->success($this->transform($application), 'Resume saved');
    }

    // GET /student/applications/{id}/resume
    public function resume(Request $request, string $id): StreamedResponse
    {
        return ResumeFile::download($request->user()->applications()->findOrFail($id));
    }

    // Private disk, random file name; the original name is only kept for display
    private function saveResume(Application $application, UploadedFile $file): void
    {
        $path = $file->store("resumes/{$application->id}", 'local');

        $application->update([
            'resume_path' => $path,
            'resume_original_name' => Str::limit(basename($file->getClientOriginalName()), 150, ''),
        ]);
    }

    private function transform(Application $application): array
    {
        return (new ApplicationResource(
            $application->load([
                'jobVacancy.company.companyProfile',
                'jobVacancy.assessmentModules',
                'assessmentResults.assessmentModule',
                'events' => fn($q) => $q->latest('id'),
            ])
        ))->resolve();
    }
}
