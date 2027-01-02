<?php

namespace App\Jobs;

use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Services\GeminiEvaluationService;
use App\Services\JobMatchCalculator;
use App\Services\SkillCamInferenceService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProcessGeminiVlmEvaluationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public array $backoff = [15, 60];

    public int $timeout = 240;

    /**
     * @param  string|null  $videoPath  Local storage path for video VLM engine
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
            $this->videoPath,
            $this->attempts() < $this->tries
        );
    }

    /**
     * Reusable evaluation processor for the persistent queue worker.
     */
    public static function executeForAssessmentResult(
        int $resultId,
        int $moduleId,
        array $keyframes,
        array $metrics,
        array $keyframeUrls = [],
        ?string $videoPath = null,
        bool $retryOnFailure = false
    ): ?ApplicationAssessmentResult {
        $result = ApplicationAssessmentResult::with('application.jobVacancy.assessmentModules')->find($resultId);
        $module = AssessmentModule::find($moduleId);

        if (! $result || ! $module) {
            return null;
        }

        if ($videoPath !== null && ($result->raw_result['video_path'] ?? null) !== $videoPath) {
            return null;
        }

        $lock = Cache::lock("gemini-vlm-evaluation:{$resultId}", 300);
        if (! $lock->get()) {
            return null;
        }

        try {
            $result = ApplicationAssessmentResult::with('application.jobVacancy.assessmentModules')->find($resultId);
            $module = AssessmentModule::find($moduleId);

            if (! $result || ! $module) {
                return null;
            }

            if ($videoPath !== null && ($result->raw_result['video_path'] ?? null) !== $videoPath) {
                return null;
            }

            if (in_array($result->raw_result['vlm_status'] ?? null, ['completed', 'pending_review', 'fallback'], true)) {
                return $result;
            }

            // Route to the appropriate evaluation engine
            $isVideoVlm = $module->usesVideoVlm() && ! empty($videoPath);

            $selectedPreviousBest = false;
            if ($isVideoVlm) {
                $rawResult = $result->raw_result ?? [];
                $capturedFrames = $rawResult['captured_frames'] ?? [];
                if (! is_array($capturedFrames) || $capturedFrames === []) {
                    $extracted = app(SkillCamInferenceService::class)->extractSnapshots(
                        $videoPath,
                        (int) $module->duration_seconds
                    );
                    foreach ($extracted['snapshots'] as $index => $snapshot) {
                        $binary = base64_decode(
                            substr($snapshot['image'], strpos($snapshot['image'], ',') + 1),
                            true
                        );
                        if ($binary === false) {
                            continue;
                        }
                        $path = "evidence/frames/app_{$result->application_id}_mod_{$module->id}_"
                            .Str::uuid()."_{$index}.jpg";
                        if (! Storage::disk('private')->put($path, $binary)) {
                            throw new \RuntimeException('Could not store server-generated proof frames.');
                        }
                        $capturedFrames[] = [
                            'stage' => $snapshot['stage'] ?? ('Video Frame '.($index + 1)),
                            'time_sec' => (float) ($snapshot['time_sec'] ?? 0),
                            'path' => $path,
                        ];
                    }
                    $rawResult['captured_frames'] = $capturedFrames;
                    $result->update(['raw_result' => $rawResult]);
                }

                // Phase 3: Full video Chain-of-Observation evaluation
                $aiEvaluation = GeminiEvaluationService::evaluateVideo($module, $videoPath, $metrics);
            } else {
                // Phase 2: Keyframe-based evaluation (original path)
                $aiEvaluation = GeminiEvaluationService::evaluate($module, $keyframes, $metrics);
            }

            if (! empty($keyframeUrls)) {
                $aiEvaluation['keyframe_urls'] = $keyframeUrls;
            }

            $rawResult = $result->raw_result ?? [];
            $machineScore = (float) ($rawResult['machine_score'] ?? $result->skillcam_score);

            // For Video VLM: select the captured snapshot closest to Gemini's best_proof_timestamp_sec
            $selectedEvidencePath = $result->evidence_path;
            $capturedFrames = $rawResult['captured_frames'] ?? [];
            if ($isVideoVlm && ! empty($capturedFrames)) {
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

                if (! empty($bestFrame['path'])) {
                    $selectedEvidencePath = $bestFrame['path'];
                }
                if (! empty($bestFrame['url'])) {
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
            $isSingleActionKeyframeReview = ! $isVideoVlm
                && ($rawResult['scoring_diagnostic']['assessment_type'] ?? null) === 'single_action';
            $targetActionVerification = $aiEvaluation['target_action_verification'] ?? null;
            $actionNeedsManualReview = $isSingleActionKeyframeReview
                && (($aiEvaluation['provider'] ?? '') !== 'gemini'
                    || ! in_array($targetActionVerification, ['verified', 'not_verified'], true));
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
            $isPendingReview = ($isVideoVlm
                && (! $hasVlmScore || $sopNeedsManualReview || $completionNeedsManualReview))
                || $actionNeedsManualReview;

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
                if ($actionNeedsManualReview) {
                    $finalScore = null;
                }
            }

            $diagnostic = $rawResult['scoring_diagnostic'] ?? null;
            if (is_array($diagnostic) && ($diagnostic['assessment_type'] ?? null) === 'single_action') {
                $physicalScore = (float) ($rawResult['machine_score'] ?? 0);
                $geminiScore = isset($aiEvaluation['vlm_quality_score']) && is_numeric($aiEvaluation['vlm_quality_score'])
                    ? (float) $aiEvaluation['vlm_quality_score']
                    : null;
                $diagnostic['physical_score'] = $physicalScore;
                $diagnostic['final_score'] = $finalScore;
                $diagnostic['fusion_formula'] = $geminiScore !== null && ($aiEvaluation['provider'] ?? '') === 'gemini'
                    ? [
                        'physical' => ['score' => $physicalScore, 'weight' => 0.40, 'contribution' => round($physicalScore * 0.40, 2)],
                        'gemini_vlm' => ['score' => $geminiScore, 'weight' => 0.60, 'contribution' => round($geminiScore * 0.60, 2)],
                        'total' => $finalScore,
                    ]
                    : null;
                $rawResult['scoring_diagnostic'] = $diagnostic;
            }

            $passed = $finalScore !== null
                ? (
                    $finalScore >= (float) $module->pass_threshold
                    && ! $hasSopViolation
                    && ! $hasCompletionViolation
                    && (($rawResult['scoring_diagnostic']['assessment_type'] ?? null) !== 'single_action'
                        || ($rawResult['scoring_diagnostic']['completion_detected'] ?? false) === true)
                    && (! $isSingleActionKeyframeReview
                        || (($aiEvaluation['provider'] ?? '') === 'gemini' && $targetActionVerification === 'verified'))
                    && ($isSingleActionKeyframeReview
                        ? (($aiEvaluation['provider'] ?? '') === 'gemini' && $targetActionVerification === 'verified')
                        : ($isVideoVlm || ! array_key_exists('passed', $metrics) || $metrics['passed'] === true))
                )
                : null;

            $attemptHistory = $rawResult['attempt_history'] ?? [];
            $attemptHistory[] = [
                'video_path' => $videoPath,
                'skillcam_score' => $finalScore,
                'passed' => $passed,
                'vlm_status' => $isPendingReview ? 'pending_review' : 'completed',
                'completed_at' => now()->toISOString(),
            ];

            $retakePolicy = $result->application?->jobVacancy?->assessmentModules
                ?->firstWhere('id', $module->id)?->pivot?->result_policy ?? 'last';
            $previousBest = $rawResult['previous_best'] ?? null;
            if (
                in_array($retakePolicy, ['best', 'highest'], true)
                && is_array($previousBest)
                && is_numeric($previousBest['skillcam_score'] ?? null)
                && is_bool($previousBest['passed'] ?? null)
            ) {
                $previousScore = (float) $previousBest['skillcam_score'];
                $previousPassed = $previousBest['passed'] ?? null;
                $keepPrevious = $finalScore === null
                    || ($previousPassed === true && $passed !== true)
                    || ($previousPassed === $passed && $previousScore >= $finalScore);

                if ($keepPrevious) {
                    $rawResult = is_array($previousBest['raw_result'] ?? null)
                        ? $previousBest['raw_result']
                        : [];
                    $rawResult['attempt_history'] = $attemptHistory;
                    $rawResult['last_attempt_result'] = end($attemptHistory);
                    $selectedEvidencePath = $previousBest['evidence_path'] ?? $selectedEvidencePath;
                    $finalScore = $previousScore;
                    $passed = is_bool($previousPassed) ? $previousPassed : null;
                    $selectedPreviousBest = true;
                } else {
                    $rawResult['attempt_history'] = $attemptHistory;
                }
            } else {
                $rawResult['attempt_history'] = $attemptHistory;
            }
            unset($rawResult['previous_best']);

            if (! $selectedPreviousBest) {
                $rawResult['vlm_status'] = $isPendingReview ? 'pending_review' : 'completed';
                $pendingReasons = [];
                if (! $hasVlmScore) {
                    $pendingReasons[] = 'AI did not return a valid video quality score.';
                }
                if ($sopNeedsManualReview) {
                    $pendingReasons[] = 'AI could not verify the required SOP sequence.';
                }
                if ($completionNeedsManualReview) {
                    $pendingReasons[] = 'AI could not confirm all required actions from the video.';
                }
                if ($actionNeedsManualReview) {
                    $pendingReasons[] = 'Keyframe evidence could not independently verify the requested action; manual review is required.';
                }
                if ($isPendingReview) {
                    $rawResult['pending_review_reason'] = implode(' ', $pendingReasons);
                } else {
                    unset($rawResult['pending_review_reason']);
                }
                $rawResult['vlm_quality_score'] = $aiEvaluation['vlm_quality_score'] ?? null;
                $rawResult['scoring_rubrics'] = $aiEvaluation['rubric_scores'] ?? [];
                $rawResult['action_timeline'] = $aiEvaluation['action_timeline'] ?? [];
                $rawResult['completion_verification'] = $aiEvaluation['completion_verification'] ?? null;
                $rawResult['target_action_verification'] = $aiEvaluation['target_action_verification'] ?? null;
                $rawResult['target_action_evidence'] = $aiEvaluation['target_action_evidence'] ?? null;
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
            }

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

                $modArrays = $modules->map(fn ($m) => [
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
            if ($retryOnFailure) {
                throw $e;
            }

            Log::warning("Gemini VLM execution failed for result {$resultId}: ".$e->getMessage());
            $rawResult = $result->raw_result ?? [];
            $rawResult['vlm_error'] = $e->getMessage();
            $isPendingReview = $module->usesVideoVlm() && ! empty($videoPath);
            $rawResult['vlm_status'] = $isPendingReview ? 'pending_review' : 'fallback';
            if ($isPendingReview) {
                $rawResult['pending_review_reason'] = 'AI video evaluation failed: '.$e->getMessage();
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
        } finally {
            $lock->release();
        }
    }

    public function failed(\Throwable $exception): void
    {
        $result = ApplicationAssessmentResult::find($this->resultId);
        if (! $result || ($result->raw_result['video_path'] ?? null) !== $this->videoPath) {
            return;
        }

        $rawResult = $result->raw_result ?? [];
        if (($rawResult['vlm_status'] ?? null) !== 'processing') {
            return;
        }

        $isVideoVlm = ($rawResult['engine'] ?? null) === 'video_vlm';
        $reason = 'AI assessment could not finish after retrying: '.$exception->getMessage();
        $rawResult['vlm_status'] = $isVideoVlm ? 'pending_review' : 'fallback';
        $rawResult['vlm_error'] = $exception->getMessage();
        $rawResult['pending_review_reason'] = $isVideoVlm ? $reason : null;
        $rawResult['ai_evaluation'] = [
            'overall_rating' => $isVideoVlm ? 'Pending Review' : 'Manual Review Required',
            'summary' => $isVideoVlm
                ? 'AI video analysis could not finish after retrying. A company reviewer must score this demonstration.'
                : 'AI quality analysis could not finish after retrying. A company reviewer must inspect the evidence.',
            'provider' => $isVideoVlm ? 'video_pending' : 'manual_review_pending',
            'engine' => $rawResult['engine'] ?? 'teachable_machine_server',
        ];
        $result->update([
            'skillcam_score' => $isVideoVlm ? null : $result->skillcam_score,
            'passed' => $isVideoVlm ? null : $result->passed,
            'raw_result' => $rawResult,
        ]);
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
