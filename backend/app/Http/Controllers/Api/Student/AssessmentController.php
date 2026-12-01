<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssessmentResultRequest;
use App\Jobs\ProcessGeminiVlmEvaluationJob;
use App\Jobs\ProcessSkillCamInferenceJob;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Services\AssessmentMediaUrl;
use App\Services\JobMatchCalculator;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AssessmentController extends Controller
{
    // GET /student/applications/{id}/assessment
    public function show(Request $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with(['jobVacancy.assessmentModules.aiModel', 'assessmentResults'])
            ->findOrFail($id);

        $results = $application->assessmentResults->keyBy('assessment_module_id');

        $modules = $application->jobVacancy->assessmentModules->map(function ($m) use ($results) {
            $result = $results->get($m->id);

            // Self-healing check: if result is pending VLM processing for > 10s, finalize it immediately
            if (
                $result
                && ($result->raw_result['vlm_status'] ?? null) === 'processing'
                && ($result->raw_result['inference_status'] ?? null) !== 'queued'
            ) {
                $completedAt = $result->completed_at ? \Carbon\Carbon::parse($result->completed_at) : null;
                if ($completedAt && $completedAt->diffInSeconds(now()) >= 10) {
                    $healed = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
                        $result->id,
                        $m->id,
                        $result->raw_result['keyframes_payload'] ?? [],
                        $result->raw_result['metrics'] ?? ['score' => $result->skillcam_score, 'passed' => $result->passed],
                        $result->raw_result['keyframe_urls'] ?? [],
                        $result->raw_result['video_path'] ?? null
                    );
                    if ($healed) {
                        $result = $healed;
                    }
                }
            }

            return [
                'id' => $m->id,
                'name' => $m->name,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'assessment_type' => $m->assessment_type ?? (! empty($m->sop_sequence) ? 'sop_sequence' : 'single_action'),
                'target_label' => $m->target_label ?: $m->aiModel?->target_label,
                'scoring_rubrics' => $m->scoring_rubrics ?? [],
                'sop_sequence' => $m->sop_sequence,
                'weight' => (int) $m->pivot->weight,
                'is_required' => (bool) $m->pivot->is_required,
                'attempt_limit' => $m->pivot->attempt_limit ?? 'one',
                'result_policy' => $m->pivot->attempt_limit === 'many' ? ($m->pivot->result_policy ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m->pivot->notify_student_before_retake ?? false),
                'ai_model' => [
                    'id' => $m->aiModel?->id,
                    'name' => $m->aiModel?->name,
                    'target_label' => $m->aiModel?->target_label,
                    'model_url' => $m->aiModel ? url("/api/ai-models/{$m->aiModel->id}/files/model.json") : null,
                    'metadata_url' => $m->aiModel ? url("/api/ai-models/{$m->aiModel->id}/files/metadata.json") : null,
                ],
                'evaluation_engine' => $m->evaluation_engine ?? 'teachable_machine',
                'result' => $result ? $this->formatResult($result) : null,
            ];
        })->values();

        $hasRetakable = $application->jobVacancy->assessmentModules
            ->contains(fn ($m) => ($m->pivot->attempt_limit ?? 'one') === 'many');

        return $this->success([
            'application_id' => $application->id,
            'application_status' => $application->status,
            'closing_date' => $application->jobVacancy?->closing_date?->format('Y-m-d'),
            'closing_date_passed' => $application->isClosingDatePassed(),
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
            'has_retakable_modules' => $hasRetakable,
            'frame_pass_confidence' => (float) config('skillforce.frame_pass_confidence'),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => JobMatchCalculator::isComplete(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
            'modules' => $modules,
        ]);
    }

    // POST /student/applications/{id}/assessment-results
    public function storeResult(AssessmentResultRequest $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with('jobVacancy.assessmentModules')
            ->findOrFail($id);

        if ($application->areAssessmentsLocked()) {
            return $this->error('Assessment has already been submitted or closed for this application.', 422);
        }

        $data = $request->validated();
        $module = $application->jobVacancy->assessmentModules->firstWhere('id', $data['assessment_module_id']);

        if (! $module) {
            return $this->error('This assessment module is not part of the job.', 422);
        }

        if ($module->usesVideoVlm()) {
            return $this->storeVideoVlmResult($request, $application, $module);
        }

        return $this->storeTeachableMachineVideoResult($request, $application, $module);
    }

    private function storeTeachableMachineVideoResult(
        AssessmentResultRequest $request,
        Application $application,
        AssessmentModule $module
    ): JsonResponse {
        $existingResult = ApplicationAssessmentResult::query()
            ->where('application_id', $application->id)
            ->where('assessment_module_id', $module->id)
            ->first();
        $attemptLimit = $module->pivot->attempt_limit ?? 'one';
        $resultPolicy = $module->pivot->result_policy ?? 'last';

        if ($attemptLimit === 'one' && $existingResult) {
            return $this->error('This assessment allows only one attempt.', 422);
        }
        if ($existingResult && in_array($existingResult->raw_result['vlm_status'] ?? null, ['processing', 'pending_review'], true)) {
            return $this->error('Wait for the current assessment to finish before starting a retake.', 422);
        }

        $extension = $this->videoExtension($request->file('video')->getMimeType());
        $videoPath = $request->file('video')->storeAs(
            'evidence/videos',
            "app_{$application->id}_mod_{$module->id}_".Str::uuid().".{$extension}",
            'private'
        );
        if (! $videoPath) {
            return $this->error('The assessment video could not be stored.', 500);
        }

        try {
            $result = DB::transaction(function () use (
                $application,
                $module,
                $videoPath,
                $attemptLimit,
                $resultPolicy
            ) {
                $existing = ApplicationAssessmentResult::query()
                    ->where('application_id', $application->id)
                    ->where('assessment_module_id', $module->id)
                    ->lockForUpdate()
                    ->first();

                if ($attemptLimit === 'one' && $existing) {
                    throw new \RuntimeException('This assessment allows only one attempt.');
                }
                if ($existing && in_array($existing->raw_result['vlm_status'] ?? null, ['processing', 'pending_review'], true)) {
                    throw new \RuntimeException('Wait for the current assessment to finish before starting a retake.');
                }

                $previousBest = $existing && in_array($resultPolicy, ['best', 'highest'], true)
                    && $existing->skillcam_score !== null
                    ? $this->snapshotResult($existing)
                    : null;
                $rawResult = [
                    'engine' => 'teachable_machine_server',
                    'inference_status' => 'queued',
                    'vlm_status' => 'processing',
                    'vlm_quality_score' => null,
                    'scoring_rubrics' => [],
                    'video_path' => $videoPath,
                    'previous_best' => $previousBest,
                    'attempt_history' => $existing?->raw_result['attempt_history'] ?? [],
                    'ai_evaluation' => [
                        'overall_rating' => 'Processing',
                        'summary' => 'Video uploaded. Server-side SkillCam inference and AI quality analysis are processing.',
                        'engine' => 'teachable_machine_server',
                    ],
                ];
                $updateData = [
                    'prediction_confidence' => $previousBest['prediction_confidence'] ?? 0,
                    'skillcam_score' => null,
                    'passed' => null,
                    'raw_result' => $rawResult,
                    'completed_at' => now(),
                ];

                if ($existing) {
                    $existing->update($updateData);

                    return $existing->fresh();
                }

                return ApplicationAssessmentResult::create(array_merge([
                    'application_id' => $application->id,
                    'assessment_module_id' => $module->id,
                    'evidence_path' => null,
                ], $updateData));
            });
        } catch (\RuntimeException $exception) {
            Storage::disk('private')->delete($videoPath);

            return $this->error($exception->getMessage(), 422);
        } catch (\Throwable $exception) {
            Storage::disk('private')->delete($videoPath);
            throw $exception;
        }

        ProcessSkillCamInferenceJob::dispatchAfterResponse($result->id, $module->id, $videoPath);
        $application->update([
            'job_match_percent' => JobMatchCalculator::calculate(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
        ]);

        return $this->success([
            'result' => $this->formatResult($result),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => JobMatchCalculator::isComplete(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
        ], 'Video assessment uploaded and queued for server-side inference', 201);
    }

    // POST /student/applications/{id}/assessments/submit
    public function submitAll(Request $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with(['jobVacancy.assessmentModules', 'assessmentResults'])
            ->findOrFail($id);

        if ($application->assessments_submitted_at !== null) {
            return $this->success([
                'assessments_submitted_at' => $application->assessments_submitted_at->toISOString(),
                'assessments_locked' => true,
            ], 'Assessment already submitted.');
        }

        if ($application->areAssessmentsLocked()) {
            return $this->error('Assessment is closed and can no longer be submitted.', 422);
        }

        $isComplete = JobMatchCalculator::isComplete(
            $this->moduleArrays($application),
            $this->scoreMap($application)
        );

        if (! $isComplete) {
            return $this->error('Please complete all required assessment modules before submitting.', 422);
        }

        $application->update(['assessments_submitted_at' => now()]);
        NotificationService::notifyCompanyAssessmentsCompleted($application);

        return $this->success([
            'assessments_submitted_at' => $application->assessments_submitted_at->toISOString(),
            'assessments_locked' => true,
        ], 'Assessment submitted to employer.');
    }

    /**
     * Handle Phase 3 Continuous Video VLM assessment submission.
     */
    private function storeVideoVlmResult(
        AssessmentResultRequest $request,
        Application $application,
        AssessmentModule $module
    ): JsonResponse {
        $existingResult = ApplicationAssessmentResult::query()
            ->where('application_id', $application->id)
            ->where('assessment_module_id', $module->id)
            ->first();
        $attemptLimit = $module->pivot->attempt_limit ?? 'one';
        $resultPolicy = $module->pivot->result_policy ?? 'last';

        if ($attemptLimit === 'one' && $existingResult) {
            return $this->error('This assessment allows only one attempt.', 422);
        }
        if ($existingResult && in_array($existingResult->raw_result['vlm_status'] ?? null, ['processing', 'pending_review'], true)) {
            return $this->error('Wait for the current assessment to finish before starting a retake.', 422);
        }

        $extension = $this->videoExtension($request->file('video')->getMimeType());
        $videoPath = $request->file('video')->storeAs(
            'evidence/videos',
            "app_{$application->id}_mod_{$module->id}_".Str::uuid().".{$extension}",
            'private'
        );
        if (! $videoPath) {
            return $this->error('The assessment video could not be stored.', 500);
        }

        try {
            $result = DB::transaction(function () use ($application, $module, $videoPath, $attemptLimit, $resultPolicy) {
                $existing = ApplicationAssessmentResult::query()
                    ->where('application_id', $application->id)
                    ->where('assessment_module_id', $module->id)
                    ->lockForUpdate()
                    ->first();

                if ($attemptLimit === 'one' && $existing) {
                    throw new \RuntimeException('This assessment allows only one attempt.');
                }
                if ($existing && in_array($existing->raw_result['vlm_status'] ?? null, ['processing', 'pending_review'], true)) {
                    throw new \RuntimeException('Wait for the current assessment to finish before starting a retake.');
                }

                $previousBest = $existing && in_array($resultPolicy, ['best', 'highest'], true)
                    && $existing->skillcam_score !== null
                    ? $this->snapshotResult($existing)
                    : null;
                $rawResult = [
                    'engine' => 'video_vlm',
                    'vlm_status' => 'processing',
                    'vlm_quality_score' => null,
                    'scoring_rubrics' => [],
                    'action_timeline' => [],
                    'video_path' => $videoPath,
                    'previous_best' => $previousBest,
                    'attempt_history' => $existing?->raw_result['attempt_history'] ?? [],
                    'ai_evaluation' => [
                        'overall_rating' => 'Analyzing',
                        'summary' => 'Video demonstration uploaded successfully. Gemini AI is analyzing the full recording.',
                        'engine' => 'video_vlm',
                    ],
                ];
                $updateData = [
                    'prediction_confidence' => $previousBest['prediction_confidence'] ?? 0,
                    'skillcam_score' => null,
                    'passed' => null,
                    'raw_result' => $rawResult,
                    'completed_at' => now(),
                ];

                if ($existing) {
                    $existing->update($updateData);

                    return $existing->fresh();
                }

                return ApplicationAssessmentResult::create(array_merge([
                    'application_id' => $application->id,
                    'assessment_module_id' => $module->id,
                    'evidence_path' => null,
                ], $updateData));
            });

            ProcessGeminiVlmEvaluationJob::dispatchAfterResponse(
                $result->id,
                $module->id,
                [],
                ['score' => 0, 'passed' => false, 'sop' => null],
                [],
                $videoPath
            );
        } catch (\RuntimeException $exception) {
            Storage::disk('private')->delete($videoPath);

            return $this->error($exception->getMessage(), 422);
        } catch (\Throwable $exception) {
            Storage::disk('private')->delete($videoPath);
            throw $exception;
        }

        $application->update([
            'job_match_percent' => JobMatchCalculator::calculate(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
        ]);
        $isComplete = JobMatchCalculator::isComplete(
            $this->moduleArrays($application),
            $this->scoreMap($application)
        );

        return $this->success([
            'result' => $this->formatResult($result),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => $isComplete,
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
        ], 'Video assessment uploaded and queued for AI evaluation', 201);
    }

    private function snapshotResult(ApplicationAssessmentResult $result): array
    {
        return [
            'prediction_confidence' => (float) $result->prediction_confidence,
            'skillcam_score' => (float) $result->skillcam_score,
            'passed' => $result->passed !== null ? (bool) $result->passed : null,
            'evidence_path' => $result->evidence_path,
            'raw_result' => $result->raw_result ?? [],
            'completed_at' => $result->completed_at?->toISOString(),
        ];
    }

    private function videoExtension(string $mimeType): string
    {
        return match (strtolower($mimeType)) {
            'video/mp4' => 'mp4',
            'video/quicktime' => 'mov',
            'video/x-matroska' => 'mkv',
            default => 'webm',
        };
    }

    private function formatResult(ApplicationAssessmentResult $r): array
    {
        $rawResult = $r->raw_result ?? [];
        $capturedFrames = $rawResult['captured_frames'] ?? [];
        $frameUrls = is_array($capturedFrames)
            ? array_values(array_filter(array_map(function ($frame, $index) use ($r) {
                if (! is_array($frame)) {
                    return null;
                }

                $url = AssessmentMediaUrl::for($r, 'frame', $index);

                return $url ? [
                    'url' => $url,
                    'stage' => $frame['stage'] ?? 'Proof',
                    'time' => $frame['time_sec'] ?? null,
                ] : null;
            }, $capturedFrames, array_keys($capturedFrames))))
            : [];
        $aiEvaluation = $rawResult['ai_evaluation'] ?? null;
        if (is_array($aiEvaluation)) {
            $aiEvaluation['video_url'] = AssessmentMediaUrl::for($r, 'video');
            $aiEvaluation['keyframe_urls'] = $frameUrls;
        }
        unset($rawResult['video_path'], $rawResult['video_url'], $rawResult['keyframe_urls']);
        if (is_array($rawResult['attempt_history'] ?? null)) {
            $rawResult['attempt_history'] = array_map(function ($attempt) {
                if (is_array($attempt)) {
                    unset($attempt['video_path'], $attempt['evidence_path']);
                }

                return $attempt;
            }, $rawResult['attempt_history']);
        }
        if (is_array($rawResult['last_attempt_result'] ?? null)) {
            unset($rawResult['last_attempt_result']['video_path'], $rawResult['last_attempt_result']['evidence_path']);
        }
        $rawResult['captured_frames'] = $frameUrls;
        $rawResult['ai_evaluation'] = $aiEvaluation;

        $attemptHistory = is_array($rawResult['attempt_history'] ?? null) ? $rawResult['attempt_history'] : [];
        $attemptCount = count($attemptHistory);
        $lastAttempt = is_array($rawResult['last_attempt_result'] ?? null)
            ? $rawResult['last_attempt_result']
            : (count($attemptHistory) > 0 ? end($attemptHistory) : null);
        $latestScore = is_array($lastAttempt) && is_numeric($lastAttempt['skillcam_score'] ?? null)
            ? (float) $lastAttempt['skillcam_score']
            : ($r->skillcam_score !== null ? (float) $r->skillcam_score : null);
        $bestScore = $r->skillcam_score !== null ? (float) $r->skillcam_score : null;
        $isNewBest = $attemptCount > 1
            && $bestScore !== null
            && $latestScore !== null
            && ! is_array($rawResult['last_attempt_result'] ?? null);

        return [
            'assessment_module_id' => $r->assessment_module_id,
            'prediction_confidence' => (float) $r->prediction_confidence,
            'skillcam_score' => $bestScore,
            'best_score' => $bestScore,
            'latest_score' => $latestScore,
            'attempt_count' => $attemptCount,
            'is_new_best' => $isNewBest,
            'machine_score' => isset($r->raw_result['machine_score']) ? (float) $r->raw_result['machine_score'] : null,
            'vlm_status' => $r->raw_result['vlm_status'] ?? 'completed',
            'vlm_quality_score' => isset($r->raw_result['vlm_quality_score']) ? (float) $r->raw_result['vlm_quality_score'] : null,
            'passed' => $r->passed !== null ? (bool) $r->passed : null,
            'evidence_url' => AssessmentMediaUrl::for($r, 'evidence'),
            'video_url' => AssessmentMediaUrl::for($r, 'video'),
            'captured_frames' => $frameUrls,
            'completed_at' => $r->completed_at?->toISOString(),
            'raw_result' => $rawResult,
        ];
    }

    private function moduleArrays(Application $application): array
    {
        return $application->jobVacancy->assessmentModules->map(fn ($m) => [
            'assessment_module_id' => $m->id,
            'weight' => (int) $m->pivot->weight,
            'is_required' => (bool) $m->pivot->is_required,
        ])->all();
    }

    // moduleId => skillcam_score (fresh from the database)
    private function scoreMap(Application $application): array
    {
        return $application->assessmentResults()
            ->pluck('skillcam_score', 'assessment_module_id')
            ->map(fn ($s) => $s !== null ? (float) $s : null)
            ->all();
    }
}
