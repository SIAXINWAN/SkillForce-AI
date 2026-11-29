<?php

namespace App\Jobs;

use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Services\GeminiEvaluationService;
use App\Services\JobMatchCalculator;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ProcessGeminiVlmEvaluationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;
    public int $timeout = 90; // Increased for video processing

    /**
     * @param int $resultId
     * @param int $moduleId
     * @param array $keyframes
     * @param array $metrics
     * @param array $keyframeUrls
     * @param string|null $videoPath  Local storage path for video VLM engine
     */
    public function __construct(
        public int $resultId,
        public int $moduleId,
        public array $keyframes,
        public array $metrics,
        public array $keyframeUrls = [],
        public ?string $videoPath = null
    ) {}

    public function handle(): void
    {
        self::executeForAssessmentResult(
            $this->resultId,
            $this->moduleId,
            $this->keyframes,
            $this->metrics,
            $this->keyframeUrls,
            $this->videoPath
        );
    }

    /**
     * Reusable evaluation processor for queue worker, dispatchAfterResponse, and self-healing requests.
     */
    public static function executeForAssessmentResult(
        int $resultId,
        int $moduleId,
        array $keyframes,
        array $metrics,
        array $keyframeUrls = [],
        ?string $videoPath = null
    ): ?ApplicationAssessmentResult {
        $result = ApplicationAssessmentResult::with('application.jobVacancy.assessmentModules')->find($resultId);
        $module = AssessmentModule::find($moduleId);

        if (!$result || !$module) {
            return null;
        }

        if ($videoPath !== null && ($result->raw_result['video_path'] ?? null) !== $videoPath) {
            return null;
        }

        try {
            // Route to the appropriate evaluation engine
            $isVideoVlm = $module->usesVideoVlm() && !empty($videoPath);

            if ($isVideoVlm) {
                // Phase 3: Full video Chain-of-Observation evaluation
                $aiEvaluation = GeminiEvaluationService::evaluateVideo($module, $videoPath, $metrics);
            } else {
                // Phase 2: Keyframe-based evaluation (original path)
                $aiEvaluation = GeminiEvaluationService::evaluate($module, $keyframes, $metrics);
            }

            if (!empty($keyframeUrls)) {
                $aiEvaluation['keyframe_urls'] = $keyframeUrls;
            }

            $rawResult = $result->raw_result ?? [];
            $machineScore = (float) ($rawResult['machine_score'] ?? $result->skillcam_score);

            // For Video VLM: select the captured snapshot closest to Gemini's best_proof_timestamp_sec
            $selectedEvidencePath = $result->evidence_path;
            $capturedFrames = $rawResult['captured_frames'] ?? [];
            if ($isVideoVlm && !empty($capturedFrames)) {
                $targetSec = isset($aiEvaluation['best_proof_timestamp_sec']) && is_numeric($aiEvaluation['best_proof_timestamp_sec'])
                    ? (float) $aiEvaluation['best_proof_timestamp_sec']
                    : null;

                $bestFrame = $capturedFrames[(int) floor(count($capturedFrames) / 2)];
                if ($targetSec !== null) {
                    $bestDiff = PHP_FLOAT_MAX;
                    foreach ($capturedFrames as $frame) {
                        $diff = abs(((float) ($frame['time_sec'] ?? 0)) - $targetSec);
                        if ($diff < $bestDiff) {
                            $bestDiff = $diff;
                            $bestFrame = $frame;
                        }
                    }
                }

                if (!empty($bestFrame['path'])) {
                    $selectedEvidencePath = $bestFrame['path'];
                }
                if (!empty($bestFrame['url'])) {
                    $aiEvaluation['keyframe_urls'] = [
                        [
                            'url' => $bestFrame['url'],
                            'stage' => 'AI-Selected Proof',
                            'time' => $bestFrame['time_sec'] ?? $targetSec,
                        ],
                    ];
                    $aiEvaluation['best_proof_time_sec'] = $bestFrame['time_sec'] ?? $targetSec;
                }
            }

            $hasVlmScore = ($aiEvaluation['provider'] ?? '') === 'gemini'
                && isset($aiEvaluation['vlm_quality_score'])
                && is_numeric($aiEvaluation['vlm_quality_score'])
                && (float) $aiEvaluation['vlm_quality_score'] >= 0
                && (float) $aiEvaluation['vlm_quality_score'] <= 100;
            $isSopAssessment = $module->assessment_type === 'sop_sequence' || ! empty($module->sop_sequence);
            $completionState = $isVideoVlm
                ? self::completionVerificationState($module, $isSopAssessment, $aiEvaluation['completion_verification'] ?? null)
                : ['valid' => true, 'incomplete' => false, 'not_observable' => false];
            $hasCompletionViolation = $isVideoVlm
                && $completionState['valid']
                && $completionState['incomplete'];
            $sopVerification = $aiEvaluation['sop_verification'] ?? null;
            $hasSopVerification = is_array($sopVerification)
                && array_key_exists('sequence_correct', $sopVerification)
                && is_bool($sopVerification['sequence_correct']);
            $actionTimeline = $aiEvaluation['action_timeline'] ?? [];
            $timelineHasSopIssue = is_array($actionTimeline) && collect($actionTimeline)->contains(
                fn ($item) => is_array($item)
                    && in_array($item['status'] ?? null, ['missing_step', 'violation'], true)
            );
            $hasSopViolation = $isVideoVlm && $isSopAssessment && (
                ($hasSopVerification && $sopVerification['sequence_correct'] === false)
                || ! empty($sopVerification['steps_missing'] ?? null)
                || ! empty($sopVerification['violations'] ?? null)
                || $timelineHasSopIssue
            );
            $sopNeedsManualReview = $isVideoVlm
                && $isSopAssessment
                && ! $hasSopVerification
                && ! $hasSopViolation
                && ! $hasCompletionViolation;
            $completionNeedsManualReview = $isVideoVlm
                && ! $hasSopViolation
                && (
                    ! $completionState['valid']
                    || ($completionState['not_observable'] && ! $hasCompletionViolation)
                );
            $isPendingReview = $isVideoVlm
                && (! $hasVlmScore || $sopNeedsManualReview || $completionNeedsManualReview);

            if ($isVideoVlm) {
                if ($hasVlmScore && ! $isPendingReview) {
                    $finalScore = round((float) $aiEvaluation['vlm_quality_score'], 1);
                } else {
                    $finalScore = null;
                }
            } else {
                // Original hybrid scoring: 40% machine + 60% AI
                $finalScore = $machineScore;
                if (($aiEvaluation['provider'] ?? '') === 'gemini' && isset($aiEvaluation['vlm_quality_score']) && is_numeric($aiEvaluation['vlm_quality_score'])) {
                    $vlmScore = (float) $aiEvaluation['vlm_quality_score'];
                    $finalScore = round(($machineScore * 0.4) + ($vlmScore * 0.6), 1);
                }
            }

            $passed = $finalScore !== null
                ? (
                    $finalScore >= (float) $module->pass_threshold
                    && ! $hasSopViolation
                    && ! $hasCompletionViolation
                )
                : null;

            $rawResult['vlm_status'] = $isPendingReview ? 'pending_review' : 'completed';
            $rawResult['vlm_quality_score'] = $aiEvaluation['vlm_quality_score'] ?? null;
            $rawResult['scoring_rubrics'] = $aiEvaluation['rubric_scores'] ?? [];
            $rawResult['action_timeline'] = $aiEvaluation['action_timeline'] ?? [];
            $rawResult['completion_verification'] = $aiEvaluation['completion_verification'] ?? null;
            if ($isVideoVlm) {
                $rawResult['completion_verification_status'] = ! $completionState['valid']
                    || $completionState['not_observable']
                    ? 'pending_review'
                    : ($hasCompletionViolation ? 'failed' : 'passed');
            }
            $rawResult['sop_verification'] = $aiEvaluation['sop_verification'] ?? null;
            if ($isVideoVlm && $isSopAssessment) {
                $rawResult['sop_verification_status'] = $isPendingReview
                    ? 'pending_review'
                    : (($hasSopViolation || $hasCompletionViolation) ? 'failed' : 'passed');
            }
            $rawResult['ai_evaluation'] = $aiEvaluation;

            // Remove large raw keyframe payload once completed to keep database lightweight
            unset($rawResult['keyframes_payload']);

            $result->update([
                'evidence_path' => $selectedEvidencePath,
                'skillcam_score' => $finalScore,
                'passed' => $passed,
                'raw_result' => $rawResult,
            ]);

            // Recalculate job matching if linked to application
            if ($result->application) {
                $app = $result->application;
                $modules = $app->jobVacancy?->assessmentModules ?? collect();
                $scores = ApplicationAssessmentResult::where('application_id', $app->id)
                    ->pluck('skillcam_score', 'assessment_module_id')
                    ->all();

                $modArrays = $modules->map(fn($m) => [
                    'id' => $m->id,
                    'assessment_module_id' => $m->id,
                    'weight' => (int) ($m->pivot->weight ?? 1),
                    'is_required' => (bool) ($m->pivot->is_required ?? true),
                ])->all();

                $match = JobMatchCalculator::calculate($modArrays, $scores);
                $app->update(['job_match_percent' => $match]);

                if ($isVideoVlm && JobMatchCalculator::isComplete($modArrays, $scores)) {
                    \App\Services\NotificationService::notifyCompanyAssessmentsCompleted($app->fresh());
                }
            }

            return $result->fresh();
        } catch (\Throwable $e) {
            Log::warning("Gemini VLM execution failed for result {$resultId}: " . $e->getMessage());
            $rawResult = $result->raw_result ?? [];
            $rawResult['vlm_error'] = $e->getMessage();
            $isPendingReview = $module->usesVideoVlm() && ! empty($videoPath);
            $rawResult['vlm_status'] = $isPendingReview ? 'pending_review' : 'fallback';
            if ($isPendingReview) {
                $rawResult['ai_evaluation'] = [
                    'overall_rating' => 'Pending Review',
                    'summary' => 'AI video analysis failed. A company reviewer must score this demonstration manually.',
                    'provider' => 'video_pending',
                    'engine' => 'video_vlm',
                ];
            }
            $result->update([
                'skillcam_score' => $isPendingReview ? null : $result->skillcam_score,
                'passed' => $isPendingReview ? null : $result->passed,
                'raw_result' => $rawResult,
            ]);
            return $result->fresh();
        }
    }

    private static function completionVerificationState(
        AssessmentModule $module,
        bool $isSopAssessment,
        mixed $verification
    ): array {
        if (
            ! is_array($verification)
            || ! is_bool($verification['all_required_actions_completed'] ?? null)
            || ! is_array($verification['requirements'] ?? null)
            || count($verification['requirements']) === 0
            || ! is_array($verification['missing_requirements'] ?? null)
        ) {
            return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
        }

        $requirements = $verification['requirements'];
        $expectedSteps = $isSopAssessment && is_array($module->sop_sequence)
            ? array_values($module->sop_sequence)
            : [];
        $seenStepNumbers = [];
        $incompleteRequirements = [];
        $hasNotObservable = false;

        foreach ($requirements as $requirement) {
            if (! is_array($requirement)) {
                return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
            }

            $stepNumber = filter_var($requirement['step_number'] ?? null, FILTER_VALIDATE_INT);
            $description = trim((string) ($requirement['requirement'] ?? ''));
            $status = $requirement['status'] ?? null;
            $evidence = trim((string) ($requirement['evidence'] ?? ''));
            $timestamp = $requirement['evidence_timestamp_sec'] ?? null;

            if (
                $stepNumber === false
                || $stepNumber < 1
                || isset($seenStepNumbers[$stepNumber])
                || $description === ''
                || $evidence === ''
                || ! in_array($status, ['completed', 'incomplete', 'not_observable'], true)
                || ($status === 'completed' && (! is_numeric($timestamp) || (float) $timestamp < 0))
                || ($status !== 'completed'
                    && $timestamp !== null
                    && (! is_numeric($timestamp) || (float) $timestamp < 0))
            ) {
                return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
            }

            if (isset($expectedSteps[$stepNumber - 1]) && $description !== trim((string) $expectedSteps[$stepNumber - 1])) {
                return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
            }

            $seenStepNumbers[$stepNumber] = true;
            if ($status === 'incomplete') {
                $incompleteRequirements[] = $description;
            } elseif ($status === 'not_observable') {
                $hasNotObservable = true;
            }
        }

        ksort($seenStepNumbers);
        $stepNumbers = array_keys($seenStepNumbers);
        if (
            ($expectedSteps !== [] && $stepNumbers !== range(1, count($expectedSteps)))
            || ($expectedSteps === [] && $stepNumbers !== range(1, count($requirements)))
        ) {
            return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
        }

        $missingRequirements = array_map(
            static fn ($item) => is_string($item) ? trim($item) : '',
            $verification['missing_requirements']
        );
        if (in_array('', $missingRequirements, true)) {
            return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
        }

        $expectedMissing = $incompleteRequirements;
        $reportedMissing = $missingRequirements;
        sort($expectedMissing);
        sort($reportedMissing);
        $allCompleted = $incompleteRequirements === []
            && ! $hasNotObservable
            && $missingRequirements === [];

        if (
            $reportedMissing !== $expectedMissing
            || $verification['all_required_actions_completed'] !== $allCompleted
        ) {
            return ['valid' => false, 'incomplete' => false, 'not_observable' => false];
        }

        return [
            'valid' => true,
            'incomplete' => $incompleteRequirements !== [] || $missingRequirements !== [],
            'not_observable' => $hasNotObservable,
        ];
    }
}
