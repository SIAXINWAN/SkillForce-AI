<?php

namespace App\Services;

use InvalidArgumentException;

final class SkillCamScorer
{
    /**
     * @param  array<int, float|int>  $frames  Target-label confidence of every frame (0-100)
     * @return array{prediction_confidence: float, skillcam_score: float, frame_count: int}
     */
    public static function score(array $frames, float $frameThreshold): array
    {
        $count = count($frames);

        if ($count === 0) {
            throw new InvalidArgumentException('At least one frame is required.');
        }

        $passedFrames = count(array_filter($frames, fn($c) => $c >= $frameThreshold));

        return [
            'prediction_confidence' => round(array_sum($frames) / $count, 2),
            'skillcam_score' => round($passedFrames / $count * 100, 2),
            'frame_count' => $count,
        ];
    }
}
