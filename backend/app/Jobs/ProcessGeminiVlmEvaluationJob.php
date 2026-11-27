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

            $isLiveGemini = in_array($aiEvaluation['provider'] ?? '', ['gemini', 'video_pending'], true);

            if ($isVideoVlm) {
                // For video VLM: Gemini score IS the authoritative score (no machine hybrid)
                if (($aiEvaluation['provider'] ?? '') === 'gemini' && isset($aiEvaluation['vlm_quality_score']) && is_numeric($aiEvaluation['vlm_quality_score'])) {
                    $finalScore = round((float) $aiEvaluation['vlm_quality_score'], 1);
                } else {
                    // Video pending manual review - keep initial score or null
                    $finalScore = $machineScore > 0 ? $machineScore : 50.0;
                }
            } else {
                // Original hybrid scoring: 40% machine + 60% AI
                $finalScore = $machineScore;
                if ($isLiveGemini && isset($aiEvaluation['vlm_quality_score']) && is_numeric($aiEvaluation['vlm_quality_score'])) {
                    $vlmScore = (float) $aiEvaluation['vlm_quality_score'];
                    $finalScore = round(($machineScore * 0.4) + ($vlmScore * 0.6), 1);
                }
            }

            $passed = $finalScore >= (float) $module->pass_threshold;

            $rawResult['vlm_status'] = 'completed';
            $rawResult['vlm_quality_score'] = $aiEvaluation['vlm_quality_score'] ?? null;
            $rawResult['scoring_rubrics'] = $aiEvaluation['rubric_scores'] ?? [];
            $rawResult['action_timeline'] = $aiEvaluation['action_timeline'] ?? [];
            $rawResult['sop_verification'] = $aiEvaluation['sop_verification'] ?? null;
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
            $rawResult['vlm_status'] = 'fallback';
            $rawResult['vlm_error'] = $e->getMessage();
            $result->update(['raw_result' => $rawResult]);
            return $result->fresh();
        }
    }
}
