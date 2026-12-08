<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateApplicationStatusRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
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
            ->with(['student.studentProfile', 'jobVacancy.assessmentModules', 'assessmentResults.assessmentModule']);

        if ($jobId = $request->query('job_id')) {
            $query->where('job_vacancy_id', $jobId);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn ($q) => $q->where('name', 'like', "%{$search}%"));
        }

        $applications = $this->orderCandidates($query)->paginate(15);

        return $this->paginated($applications, ApplicationResource::class);
    }

    // List candidates of one job (GET /company/jobs/{id}/applications)
    public function index(Request $request, string $jobId): JsonResponse
    {
        $job = $request->user()->jobVacancies()->findOrFail($jobId);

        $query = $job->applications()
            ->with(['student.studentProfile', 'jobVacancy.assessmentModules', 'assessmentResults.assessmentModule']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn ($q) => $q->where('name', 'like', "%{$search}%"));
        }

        $applications = $this->orderCandidates($query)->paginate(15);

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
        $fullTimeConflict = $newStatus === 'hired'
            && $this->hasOtherActiveFullTimeEmployment($application);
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

        return $this->success(
            $this->transform($application),
            $fullTimeConflict
                ? 'Note: Candidate currently holds an active full-time role at another company'
                : 'Application status updated'
        );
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
            $manualReview = [
                'score' => $score,
                'decision' => $passed ? 'passed' : 'failed',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now()->toISOString(),
            ];
            $attemptHistory = $rawResult['attempt_history'] ?? [];
            $attemptHistory[] = [
                'video_path' => $rawResult['video_path'] ?? null,
                'skillcam_score' => $score,
                'passed' => $passed,
                'vlm_status' => 'completed',
                'manual_review' => $manualReview,
                'completed_at' => now()->toISOString(),
            ];
            $retakePolicy = $module->pivot->result_policy ?? 'last';
            $previousBest = $rawResult['previous_best'] ?? null;
            $keepPrevious = in_array($retakePolicy, ['best', 'highest'], true)
                && is_array($previousBest)
                && is_numeric($previousBest['skillcam_score'] ?? null)
                && is_bool($previousBest['passed'] ?? null)
                && (
                    (($previousBest['passed'] ?? null) === true && ! $passed)
                    || (($previousBest['passed'] ?? null) === $passed
                        && (float) $previousBest['skillcam_score'] >= $score)
                );

            if ($keepPrevious) {
                $rawResult = is_array($previousBest['raw_result'] ?? null) ? $previousBest['raw_result'] : [];
                $rawResult['attempt_history'] = $attemptHistory;
                $rawResult['last_attempt_result'] = end($attemptHistory);
                $result->update([
                    'skillcam_score' => (float) $previousBest['skillcam_score'],
                    'passed' => (bool) $previousBest['passed'],
                    'evidence_path' => $previousBest['evidence_path'] ?? $result->evidence_path,
                    'raw_result' => $rawResult,
                    'completed_at' => now(),
                ]);
            } else {
                unset($rawResult['previous_best']);
                $rawResult['attempt_history'] = $attemptHistory;
                $rawResult['vlm_status'] = 'completed';
                $rawResult['manual_review'] = $manualReview;
                if (($rawResult['completion_verification_status'] ?? null) === 'pending_review') {
                    $rawResult['completion_verification_status'] = $passed ? 'passed' : 'failed';
                }
                if (($rawResult['sop_verification_status'] ?? null) === 'pending_review') {
                    $rawResult['sop_verification_status'] = $passed ? 'passed' : 'failed';
                }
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
            }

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
            ->whereHas('jobVacancy', fn ($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);
    }

    private function hasOtherActiveFullTimeEmployment(Application $application): bool
    {
        $application->loadMissing('jobVacancy');

        return Worker::query()
            ->where('student_id', $application->student_id)
            ->where('status', 'active')
            ->where('company_id', '!=', $application->jobVacancy->company_id)
            ->where(function ($query) {
                $query->where('employment_type', 'full_time')
                    ->orWhereExists(function ($subquery) {
                        $subquery->selectRaw('1')
                            ->from('applications')
                            ->join('job_vacancies', 'applications.job_vacancy_id', '=', 'job_vacancies.id')
                            ->whereColumn('applications.student_id', 'workers.student_id')
                            ->whereColumn('job_vacancies.company_id', 'workers.company_id')
                            ->where('applications.status', 'hired')
                            ->where('job_vacancies.employment_type', 'full_time');
                    });
            })
            ->exists();
    }

    private function orderCandidates($query)
    {
        $failedRequired = 'EXISTS (
            SELECT 1
            FROM job_assessment_modules jam
            JOIN application_assessment_results aar
              ON aar.application_id = applications.id
             AND aar.assessment_module_id = jam.assessment_module_id
            WHERE jam.job_vacancy_id = applications.job_vacancy_id
              AND jam.is_required = 1
              AND aar.passed = 0
        )';
        $pendingRequired = 'EXISTS (
            SELECT 1
            FROM job_assessment_modules jam
            LEFT JOIN application_assessment_results aar
              ON aar.application_id = applications.id
             AND aar.assessment_module_id = jam.assessment_module_id
            WHERE jam.job_vacancy_id = applications.job_vacancy_id
              AND jam.is_required = 1
              AND (aar.id IS NULL OR aar.passed IS NULL)
        )';

        return $query
            ->orderByRaw("CASE WHEN {$failedRequired} THEN 2 WHEN {$pendingRequired} THEN 1 ELSE 0 END")
            ->orderByRaw('job_match_percent is null')
            ->orderByDesc('job_match_percent')
            ->orderByDesc('id');
    }

    private function transform(Application $application): array
    {
        $application->load([
            'jobVacancy.company.companyProfile',
            'jobVacancy.assessmentModules',
            'student.studentProfile',
            'assessmentResults.assessmentModule',
            'events' => fn ($q) => $q->latest('id'),
        ]);

        // Self-healing check: if any result is stuck in 'processing' for > 10s, execute and finalize
        foreach ($application->assessmentResults as $r) {
            if (
                ($r->raw_result['vlm_status'] ?? null) === 'processing'
                && ($r->raw_result['inference_status'] ?? null) !== 'queued'
            ) {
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

        $data = (new ApplicationResource($application))->resolve();
        $data['has_other_active_full_time_employment'] = $this->hasOtherActiveFullTimeEmployment($application);

        return $data;
    }
}
