<?php

namespace App\Console\Commands;

use App\Models\ApplicationAssessmentResult;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class MigrateSkillCamPublicMedia extends Command
{
    protected $signature = 'skillcam:migrate-public-media {--dry-run : Report files without moving them}';

    protected $description = 'Move existing public SkillCam evidence and videos to private storage.';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $migrated = 0;
        $failures = 0;

        ApplicationAssessmentResult::query()->chunkById(100, function ($results) use ($dryRun, &$migrated, &$failures) {
            foreach ($results as $result) {
                $rawResult = $result->raw_result ?? [];
                $paths = [];
                if (is_string($result->evidence_path) && $result->evidence_path !== '') {
                    $paths[] = $result->evidence_path;
                }
                if (is_string($rawResult['video_path'] ?? null)) {
                    $paths[] = $rawResult['video_path'];
                }
                foreach ($rawResult['captured_frames'] ?? [] as $frame) {
                    if (is_array($frame) && is_string($frame['path'] ?? null)) {
                        $paths[] = $frame['path'];
                    }
                }

                foreach (array_unique($paths) as $path) {
                    if (! Storage::disk('public')->exists($path)) {
                        continue;
                    }
                    $migrated++;
                    if ($dryRun) {
                        $this->line("Would migrate {$path}");

                        continue;
                    }

                    try {
                        if (! Storage::disk('private')->exists($path)) {
                            $stream = Storage::disk('public')->readStream($path);
                            if ($stream === false) {
                                throw new \RuntimeException("Could not read {$path} from public storage.");
                            }
                            try {
                                $stored = Storage::disk('private')->writeStream($path, $stream);
                            } finally {
                                if (is_resource($stream)) {
                                    fclose($stream);
                                }
                            }
                            if (! $stored) {
                                throw new \RuntimeException("Could not write {$path} to private storage.");
                            }
                        }
                        if (! Storage::disk('public')->delete($path)) {
                            throw new \RuntimeException("Could not remove {$path} from public storage.");
                        }
                    } catch (\Throwable $exception) {
                        $failures++;
                        $this->error("Failed to migrate {$path}: {$exception->getMessage()}");
                    }
                }

                if (! $dryRun && $paths !== []) {
                    unset($rawResult['video_url']);
                    if (isset($rawResult['ai_evaluation']) && is_array($rawResult['ai_evaluation'])) {
                        unset($rawResult['ai_evaluation']['video_url']);
                    }
                    foreach ($rawResult['captured_frames'] ?? [] as &$frame) {
                        if (is_array($frame)) {
                            unset($frame['url']);
                        }
                    }
                    unset($frame);
                    $result->update(['raw_result' => $rawResult]);
                }
            }
        });

        $this->info(($dryRun ? 'Files identified: ' : 'Files migrated: ').$migrated);
        if ($failures > 0) {
            $this->error("Migration failures: {$failures}");

            return self::FAILURE;
        }

        return self::SUCCESS;
    }
}
