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
    public int $timeout = 40;

    /**
     * @param int $resultId
     * @param int $moduleId
     * @param array $keyframes
     * @param array $metrics
     * @param array $keyframeUrls
     */
    public function __construct(
        public int $resultId,
        public int $moduleId,
        public array $keyframes,
        public array $metrics,
        public array $keyframeUrls = []
    ) {}

    public function handle(): void
    {
        self::executeForAssessmentResult(
            $this->resultId,
            $this->moduleId,
            $this->keyframes,
            $this->metrics,
            $this->keyframeUrls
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
        array $keyframeUrls = []
    ): ?ApplicationAssessmentResult {
        $result = ApplicationAssessmentResult::with('application.jobVacancy.assessmentModules')->find($resultId);
        $module = AssessmentModule::find($moduleId);

        if (!$result || !$module) {
            return null;
        }

        try {
            $aiEvaluation = GeminiEvaluationService::evaluate($module, $keyframes, $metrics);
            if (!empty($keyframeUrls)) {
                $aiEvaluation['keyframe_urls'] = $keyframeUrls;
            }

            $rawResult = $result->raw_result ?? [];
            $machineScore = (float) ($rawResult['machine_score'] ?? $result->skillcam_score);

            $isLiveGemini = ($aiEvaluation['provider'] ?? '') === 'gemini';
            $finalScore = $machineScore;

            if ($isLiveGemini && isset($aiEvaluation['vlm_quality_score']) && is_numeric($aiEvaluation['vlm_quality_score'])) {
                $vlmScore = (float) $aiEvaluation['vlm_quality_score'];
                // Harmonized scoring: 40% machine physical compliance + 60% multimodal AI quality assessment
                $finalScore = round(($machineScore * 0.4) + ($vlmScore * 0.6), 1);
            } else {
                // If Gemini API is offline/unavailable and rule fallback was used,
                // do NOT synthesize a fake 60% VLM weighting. Honor the genuine machine score directly.
                $finalScore = $machineScore;
            }
            $passed = $finalScore >= (float) $module->pass_threshold;

            $rawResult['vlm_status'] = 'completed';
            $rawResult['vlm_quality_score'] = $isLiveGemini ? ($aiEvaluation['vlm_quality_score'] ?? null) : null;
            $rawResult['scoring_rubrics'] = $aiEvaluation['rubric_scores'] ?? [];
            $rawResult['ai_evaluation'] = $aiEvaluation;

            // Remove large raw keyframe payload once completed to keep database lightweight
            unset($rawResult['keyframes_payload']);

            $result->update([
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
