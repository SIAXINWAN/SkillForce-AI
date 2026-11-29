<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateApplicationStatusRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Models\Worker;
use App\Services\ApplicationEventBuilder;
use App\Services\JobMatchCalculator;
use App\Services\NotificationService;
use App\Services\ResumeFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ApplicationController extends Controller
{
    // List all candidates across all company jobs (GET /company/applications)
    public function candidates(Request $request): JsonResponse
    {
        $companyJobIds = $request->user()->jobVacancies()->pluck('id');

        $query = Application::whereIn('job_vacancy_id', $companyJobIds)
            ->with(['student.studentProfile', 'jobVacancy', 'assessmentResults.assessmentModule']);

        if ($jobId = $request->query('job_id')) {
            $query->where('job_vacancy_id', $jobId);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn($q) => $q->where('name', 'like', "%{$search}%"));
        }

        $applications = $query
            ->orderByRaw('job_match_percent is null')
            ->orderByDesc('job_match_percent')
            ->orderByDesc('id')
            ->paginate(15);

        return $this->paginated($applications, ApplicationResource::class);
    }

    // List candidates of one job (GET /company/jobs/{id}/applications)
    public function index(Request $request, string $jobId): JsonResponse
    {
        $job = $request->user()->jobVacancies()->findOrFail($jobId);

        $query = $job->applications()
            ->with(['student.studentProfile', 'assessmentResults.assessmentModule']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn($q) => $q->where('name', 'like', "%{$search}%"));
        }

        // Highest Job Match % first, candidates without a score last
        $applications = $query
            ->orderByRaw('job_match_percent is null')
            ->orderByDesc('job_match_percent')
            ->orderByDesc('id')
            ->paginate(15);

        return $this->paginated($applications, ApplicationResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return $this->success($this->transform($this->findOwned($request, $id)));
    }

    // GET /company/applications/{id}/resume
    public function resume(Request $request, string $id): StreamedResponse
    {
        return ResumeFile::download($this->findOwned($request, $id));
    }

    public function updateStatus(UpdateApplicationStatusRequest $request, string $id): JsonResponse
    {
        $application = $this->findOwned($request, $id)->loadMissing('jobVacancy.company.companyProfile');

        if ($application->status === 'hired') {
            return $this->error('A hired application can no longer be changed.', 422);
        }

        $data = $request->validated();
        $oldStatus = $application->status;
        $newStatus = $data['status'];
        $interviewing = $newStatus === 'interviewing';
        $interviewAt = isset($data['interview_at']) ? Carbon::parse($data['interview_at']) : null;

        $timeChanged = $interviewing && $interviewAt
            && (! $application->interview_at || ! $interviewAt->equalTo($application->interview_at));
        $detailsChanged = $interviewing
            && array_key_exists('interview_details', $data)
            && ($data['interview_details'] ?? null) !== $application->interview_details;
        $interviewAction = $interviewing && ($timeChanged || $detailsChanged);

        $job = $application->jobVacancy;
        if (
            ($newStatus !== $oldStatus || $interviewAction)
            && $application->assessments_submitted_at === null
            && $job->assessmentModules()->exists()
        ) {
            return $this->error('The candidate must submit their final assessment before the application status can be changed.', 422);
        }

        // A new or rescheduled interview must be in the future
        if ($interviewing && ($oldStatus !== 'interviewing' || $timeChanged) && $interviewAt->isPast()) {
            return $this->error('The interview time must be in the future.', 422);
        }

        $companyName = $job->company?->companyProfile?->company_name ?? $job->company?->name ?? 'the company';

        DB::transaction(function () use (
            $request,
            $application,
            $data,
            $oldStatus,
            $newStatus,
            $interviewing,
            $interviewAt,
            $timeChanged,
            $detailsChanged,
            $job,
            $companyName
        ) {
            $application->update([
                'status' => $newStatus,
                // Keep the old notes when the field is not sent
                'company_notes' => array_key_exists('company_notes', $data)
                    ? $data['company_notes']
                    : $application->company_notes,
                'interview_at' => $interviewing ? $interviewAt : $application->interview_at,
                'interview_details' => $interviewing && array_key_exists('interview_details', $data)
                    ? $data['interview_details']
                    : $application->interview_details,
            ]);

            // Status history and student notification
            $event = ApplicationEventBuilder::forStatusChange($oldStatus, $newStatus, $job->title, $companyName);

            if ($event) {
                $application->events()->create([
                    ...$event,
                    'type' => 'status_changed',
                    'from_status' => $oldStatus,
                    'to_status' => $newStatus,
                    'changed_by' => $request->user()->id,
                ]);

                NotificationService::notifyStudentStatusChange($application, $newStatus, $event);
            } elseif ($interviewing && ($timeChanged || $detailsChanged)) {
                $application->events()->create([
                    ...ApplicationEventBuilder::forInterviewUpdate($job->title, $companyName),
                    'type' => 'interview_updated',
                    'from_status' => $oldStatus,
                    'to_status' => $newStatus,
                    'changed_by' => $request->user()->id,
                ]);

                NotificationService::notifyStudentInterviewUpdated($application);
            }

            // Hired students automatically become workers of the company
            if ($newStatus === 'hired') {
                Worker::firstOrCreate(
                    ['company_id' => $job->company_id, 'student_id' => $application->student_id],
                    [
                        'application_id' => $application->id,
                        'employment_type' => $job->employment_type,
                        'availability' => 'available',
                        'status' => 'active',
                        'start_date' => today(),
                    ]
                );
            }
        });

        return $this->success($this->transform($application), 'Application status updated');
    }

    public function reviewAssessment(Request $request, string $id, string $resultId): JsonResponse
    {
        $data = $request->validate([
            'score' => ['required', 'numeric', 'between:0,100'],
            'decision' => ['required', 'in:passed,failed'],
        ]);

        return DB::transaction(function () use ($request, $id, $resultId, $data) {
            $application = $this->findOwned($request, $id)
                ->load(['jobVacancy.assessmentModules', 'assessmentResults']);
            $result = $application->assessmentResults()
                ->whereKey($resultId)
                ->lockForUpdate()
                ->first();

            if (! $result) {
                return $this->error('Assessment result not found.', 404);
            }
            if (($result->raw_result['vlm_status'] ?? null) !== 'pending_review') {
                return $this->error('Only assessments pending manual review can be scored.', 422);
            }

            $module = $application->jobVacancy->assessmentModules
                ->firstWhere('id', $result->assessment_module_id);
            if (! $module) {
                return $this->error('Assessment module not found.', 404);
            }

            $score = round((float) $data['score'], 2);
            $passed = $score >= (float) $module->pass_threshold;
            if (($data['decision'] === 'passed') !== $passed) {
                return $this->error(
                    'The selected decision must match the score and assessment pass threshold.',
                    422
                );
            }

            $rawResult = $result->raw_result ?? [];
            $rawResult['vlm_status'] = 'completed';
            $rawResult['manual_review'] = [
                'score' => $score,
                'decision' => $passed ? 'passed' : 'failed',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now()->toISOString(),
            ];
            $rawResult['ai_evaluation'] = array_merge($rawResult['ai_evaluation'] ?? [], [
                'overall_rating' => $passed ? 'Pass' : 'Needs Improvement',
                'summary' => "Company reviewer completed the assessment with a score of {$score}%.",
                'provider' => 'manual_review',
                'engine' => 'video_vlm',
            ]);
            $result->update([
                'skillcam_score' => $score,
                'passed' => $passed,
                'raw_result' => $rawResult,
                'completed_at' => now(),
            ]);

            $modules = $application->jobVacancy->assessmentModules->map(fn ($assessmentModule) => [
                'id' => $assessmentModule->id,
                'weight' => (int) ($assessmentModule->pivot->weight ?? 1),
                'is_required' => (bool) ($assessmentModule->pivot->is_required ?? true),
            ])->all();
            $scores = $application->assessmentResults()
                ->pluck('skillcam_score', 'assessment_module_id')
                ->map(fn ($value) => $value !== null ? (float) $value : null)
                ->all();
            $application->update([
                'job_match_percent' => JobMatchCalculator::calculate($modules, $scores),
            ]);

            return $this->success(
                $this->transform($application->fresh()),
                'Manual assessment review saved.'
            );
        });
    }

    // Only applications that belong to jobs of the logged-in company
    private function findOwned(Request $request, string $id): Application
    {
        return Application::query()
            ->whereHas('jobVacancy', fn($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);
    }

    private function transform(Application $application): array
    {
        $application->load([
            'jobVacancy.company.companyProfile',
            'jobVacancy.assessmentModules',
            'student.studentProfile',
            'assessmentResults.assessmentModule',
            'events' => fn($q) => $q->latest('id'),
        ]);

        // Self-healing check: if any result is stuck in 'processing' for > 10s, execute and finalize
        foreach ($application->assessmentResults as $r) {
            if (($r->raw_result['vlm_status'] ?? null) === 'processing') {
                $completedAt = $r->completed_at ? \Carbon\Carbon::parse($r->completed_at) : null;
                if ($completedAt && $completedAt->diffInSeconds(now()) >= 10) {
                    \App\Jobs\ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
                        $r->id,
                        $r->assessment_module_id,
                        $r->raw_result['keyframes_payload'] ?? [],
                        $r->raw_result['metrics'] ?? ['score' => $r->skillcam_score, 'passed' => $r->passed],
                        $r->raw_result['keyframe_urls'] ?? [],
                        $r->raw_result['video_path'] ?? null
                    );
                }
            }
        }
        $application->refresh();

        return (new ApplicationResource($application))->resolve();
    }
}
