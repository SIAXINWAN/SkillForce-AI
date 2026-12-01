<?php

namespace App\Services;

use App\Models\AssessmentModule;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\Process\Process;

class SkillCamInferenceService
{
    public function evaluate(AssessmentModule $module, string $videoPath): array
    {
        $module->loadMissing('aiModel');
        $model = $module->aiModel;

        if (! $model || $model->status !== 'active') {
            throw new RuntimeException('The configured SkillCam model is unavailable.');
        }

        $modelDisk = Storage::disk('local');
        $videoDisk = Storage::disk('private');
        foreach ([$model->model_path, $model->metadata_path, $model->weights_path] as $path) {
            if (! is_string($path) || ! $modelDisk->exists($path)) {
                throw new RuntimeException('The configured SkillCam model files are incomplete.');
            }
        }
        if (! $videoDisk->exists($videoPath)) {
            throw new RuntimeException('The submitted SkillCam video is unavailable.');
        }

        $scriptPath = base_path('skillcam-inference/infer.js');
        if (! is_file($scriptPath)) {
            throw new RuntimeException('The SkillCam inference runtime is not installed.');
        }

        $input = [
            'video_path' => $videoDisk->path($videoPath),
            'model_path' => $modelDisk->path($model->model_path),
            'metadata_path' => $modelDisk->path($model->metadata_path),
            'weights_path' => $modelDisk->path($model->weights_path),
            'target_label' => $module->target_label ?: $model->target_label,
            'sop_steps' => is_array($module->sop_sequence) ? array_values($module->sop_sequence) : [],
            'duration_seconds' => (int) $module->duration_seconds,
        ];

        $result = $this->runInference($input, max(120, ((int) $module->duration_seconds * 2) + 60));
        if (
            ! is_array($result['frame_confidences'] ?? null)
            || count($result['frame_confidences']) < 5
            || ! is_array($result['timeline'] ?? null)
            || ! is_array($result['snapshots'] ?? null)
        ) {
            throw new RuntimeException('Server-side SkillCam inference returned an invalid result.');
        }

        return $result;
    }

    public function extractSnapshots(string $videoPath, int $durationSeconds): array
    {
        $videoDisk = Storage::disk('private');
        if (! $videoDisk->exists($videoPath)) {
            throw new RuntimeException('The submitted video is unavailable.');
        }

        $result = $this->runInference([
            'action' => 'extract',
            'video_path' => $videoDisk->path($videoPath),
            'duration_seconds' => $durationSeconds,
        ], max(60, $durationSeconds + 30));

        if (! is_array($result['snapshots'] ?? null) || $result['snapshots'] === []) {
            throw new RuntimeException('Server-side video proof extraction returned no frames.');
        }

        return $result;
    }

    private function runInference(array $input, int $timeout): array
    {
        $process = new Process([
            (string) config('skillforce.skillcam_node_binary', 'node'),
            base_path('skillcam-inference/infer.js'),
        ]);
        $process->setWorkingDirectory(base_path('skillcam-inference'));
        $process->setEnv($this->buildProcessEnv());
        $process->setInput(json_encode($input, JSON_THROW_ON_ERROR));
        $process->setTimeout($timeout);
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException(
                'Server-side SkillCam inference failed: '.trim($process->getErrorOutput())
            );
        }

        $result = json_decode($process->getOutput(), true);
        if (! is_array($result)) {
            throw new RuntimeException('Server-side SkillCam inference returned an invalid result.');
        }

        return $result;
    }

    /**
     * Merge current system environment variables so Node.js on Windows receives
     * SystemRoot, WINDIR, PATH, TEMP, etc. required by ncrypto::CSPRNG.
     *
     * @return array<string, string>
     */
    private function buildProcessEnv(): array
    {
        $env = [];

        $sources = [
            getenv(),
            $_ENV,
            array_filter($_SERVER, static fn ($value): bool => is_scalar($value)),
        ];

        foreach ($sources as $source) {
            if (! is_array($source)) {
                continue;
            }
            foreach ($source as $key => $value) {
                if (is_string($key) && is_scalar($value) && (string) $value !== '') {
                    $env[$key] = (string) $value;
                }
            }
        }

        foreach (['SystemRoot', 'WINDIR', 'PATH', 'TEMP', 'TMP', 'COMSPEC', 'PATHEXT'] as $criticalKey) {
            if (isset($env[$criticalKey])) {
                continue;
            }
            $value = getenv($criticalKey);
            if (is_string($value) && $value !== '') {
                $env[$criticalKey] = $value;
            }
        }

        return $env;
    }
}
