<?php

namespace App\Jobs;

use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Services\JobMatchCalculator;
use App\Services\SkillCamInferenceService;
use App\Services\SkillCamScorer;
use App\Services\SopSequenceEvaluator;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class ProcessSkillCamInferenceJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public array $backoff = [15, 60];

    public int $timeout = 600;

    public function __construct(
        public int $resultId,
        public int $moduleId,
        public string $videoPath
    ) {}

    public function handle(SkillCamInferenceService $inferenceService): void
    {
        $result = ApplicationAssessmentResult::with('application.jobVacancy.assessmentModules')->find($this->resultId);
        $module = AssessmentModule::find($this->moduleId);

        if (
            ! $result
            || ! $module
            || ($result->raw_result['video_path'] ?? null) !== $this->videoPath
        ) {
            return;
        }

        try {
            $inference = $inferenceService->evaluate($module, $this->videoPath);
            $expectedSteps = is_array($module->sop_sequence)
                ? array_values($module->sop_sequence)
                : [];
            $sopResult = $expectedSteps !== []
                ? SopSequenceEvaluator::evaluate($expectedSteps, $inference['timeline'])
                : null;
            $threshold = (float) config('skillforce.frame_pass_confidence');
            $scored = SkillCamScorer::score(
                $inference['frame_confidences'],
                $threshold,
                $sopResult,
                $sopResult === null
            );
            $passed = $scored['skillcam_score'] >= (float) $module->pass_threshold
                && ($sopResult === null || $sopResult['compliant']);

            $capturedFrames = [];
            foreach ($inference['snapshots'] as $index => $snapshot) {
                if (! is_array($snapshot) || ! is_string($snapshot['image'] ?? null)) {
                    continue;
                }
                if (! preg_match('/^data:image\/jpeg;base64,/', $snapshot['image'])) {
                    continue;
                }

                $binary = base64_decode(substr($snapshot['image'], strpos($snapshot['image'], ',') + 1), true);
                if ($binary === false) {
                    continue;
                }

                $path = "evidence/frames/app_{$result->application_id}_mod_{$module->id}_"
                    .Str::uuid()."_{$index}.jpg";
                if (! Storage::disk('private')->put($path, $binary)) {
                    throw new \RuntimeException('Could not store server-generated proof frames.');
                }
                $capturedFrames[] = [
                    'stage' => $snapshot['stage'] ?? ('Frame '.($index + 1)),
                    'time_sec' => (float) ($snapshot['time_sec'] ?? 0),
                    'path' => $path,
                ];
            }

            $evidencePath = null;
            if (is_string($inference['evidence_image'] ?? null)
                && preg_match('/^data:image\/jpeg;base64,/', $inference['evidence_image'])) {
                $binary = base64_decode(
                    substr($inference['evidence_image'], strpos($inference['evidence_image'], ',') + 1),
                    true
                );
                if ($binary !== false) {
                    $evidencePath = "evidence/app_{$result->application_id}_mod_{$module->id}_"
                        .Str::uuid().'.jpg';
                    if (! Storage::disk('private')->put($evidencePath, $binary)) {
                        throw new \RuntimeException('Could not store server-generated assessment evidence.');
                    }
                }
            }
            $evidencePath ??= $capturedFrames[0]['path'] ?? null;

            $rawResult = $result->raw_result ?? [];
            $rawResult['engine'] = 'teachable_machine_server';
            $rawResult['inference_status'] = 'completed';
            $rawResult['inference_fps'] = (int) ($inference['inference_fps'] ?? 2);
            $rawResult['frame_count'] = $scored['frame_count'];
            $rawResult['frame_threshold'] = $threshold;
            $rawResult['machine_score'] = $scored['skillcam_score'];
            $rawResult['scoring_diagnostic'] = $scored['scoring_diagnostic'];
            $rawResult['frame_confidences'] = $inference['frame_confidences'];
            $rawResult['timeline'] = $inference['timeline'];
            $rawResult['sop'] = $sopResult;
            $rawResult['captured_frames'] = $capturedFrames;
            $rawResult['metrics'] = [
                'score' => $scored['skillcam_score'],
                'passed' => $passed,
                'sop' => $sopResult,
                'scoring_diagnostic' => $scored['scoring_diagnostic'],
            ];
            $rawResult['vlm_status'] = 'processing';

            $result->update([
                'prediction_confidence' => $scored['prediction_confidence'],
                'skillcam_score' => null,
                'passed' => null,
                'evidence_path' => $evidencePath,
                'raw_result' => $rawResult,
            ]);

            $keyframes = array_map(fn ($snapshot) => [
                'stage' => $snapshot['stage'] ?? 'Proof',
                'time' => $snapshot['time_sec'] ?? null,
                'image' => $snapshot['image'],
            ], $inference['snapshots']);
            $keyframeUrls = array_map(fn ($frame) => [
                'stage' => $frame['stage'],
                'time' => $frame['time_sec'],
                'path' => $frame['path'],
            ], $capturedFrames);

            ProcessGeminiVlmEvaluationJob::dispatch(
                $result->id,
                $module->id,
                $keyframes,
                $rawResult['metrics'],
                $keyframeUrls,
                $this->videoPath
            );
        } catch (Throwable $exception) {
            if ($this->attempts() < $this->tries) {
                throw $exception;
            }

            Log::warning("Server-side SkillCam inference failed for result {$this->resultId}: {$exception->getMessage()}");
            $rawResult = $result->raw_result ?? [];
            $attemptHistory = $rawResult['attempt_history'] ?? [];
            $attemptHistory[] = [
                'video_path' => $this->videoPath,
                'vlm_status' => 'pending_review',
                'error' => $exception->getMessage(),
                'completed_at' => now()->toISOString(),
            ];
            $retakePolicy = $result->application?->jobVacancy?->assessmentModules
                ?->firstWhere('id', $module->id)?->pivot?->result_policy ?? 'last';
            $previousBest = $rawResult['previous_best'] ?? null;
            $keepPrevious = in_array($retakePolicy, ['best', 'highest'], true)
                && is_array($previousBest)
                && is_numeric($previousBest['skillcam_score'] ?? null)
                && is_bool($previousBest['passed'] ?? null);

            if ($keepPrevious) {
                $rawResult = is_array($previousBest['raw_result'] ?? null) ? $previousBest['raw_result'] : [];
                $rawResult['attempt_history'] = $attemptHistory;
                $rawResult['last_attempt_result'] = end($attemptHistory);
                $result->update([
                    'skillcam_score' => (float) $previousBest['skillcam_score'],
                    'passed' => $previousBest['passed'],
                    'evidence_path' => $previousBest['evidence_path'] ?? $result->evidence_path,
                    'raw_result' => $rawResult,
                ]);
            } else {
                $rawResult['inference_status'] = 'failed';
                $rawResult['vlm_status'] = 'pending_review';
                $rawResult['vlm_error'] = $exception->getMessage();
                $rawResult['attempt_history'] = $attemptHistory;
                $rawResult['ai_evaluation'] = [
                    'overall_rating' => 'Pending Review',
                    'summary' => 'Server-side SkillCam inference failed. A company reviewer must inspect the video and score this demonstration manually.',
                    'provider' => 'server_inference_pending',
                    'engine' => 'teachable_machine_server',
                ];
                $result->update([
                    'skillcam_score' => null,
                    'passed' => null,
                    'raw_result' => $rawResult,
                ]);
            }

            $application = $result->application;
            if ($application) {
                $modules = $application->jobVacancy?->assessmentModules ?? collect();
                $scores = ApplicationAssessmentResult::query()
                    ->where('application_id', $application->id)
                    ->pluck('skillcam_score', 'assessment_module_id')
                    ->all();
                $moduleArrays = $modules->map(fn ($assessmentModule) => [
                    'assessment_module_id' => $assessmentModule->id,
                    'weight' => (int) ($assessmentModule->pivot->weight ?? 1),
                    'is_required' => (bool) ($assessmentModule->pivot->is_required ?? true),
                ])->all();
                $application->update([
                    'job_match_percent' => JobMatchCalculator::calculate($moduleArrays, $scores),
                ]);
            }
        }
    }

    public function failed(Throwable $exception): void
    {
        $result = ApplicationAssessmentResult::find($this->resultId);
        if (! $result || ($result->raw_result['video_path'] ?? null) !== $this->videoPath) {
            return;
        }

        $rawResult = $result->raw_result ?? [];
        $rawResult['inference_status'] = 'failed';
        $rawResult['vlm_status'] = 'pending_review';
        $rawResult['vlm_error'] = $exception->getMessage();
        $rawResult['pending_review_reason'] = 'Server-side SkillCam processing could not finish after retrying. A company reviewer must inspect the video.';
        $rawResult['ai_evaluation'] = [
            'overall_rating' => 'Pending Review',
            'summary' => $rawResult['pending_review_reason'],
            'provider' => 'server_inference_pending',
            'engine' => 'teachable_machine_server',
        ];
        $result->update(['skillcam_score' => null, 'passed' => null, 'raw_result' => $rawResult]);
    }
}
