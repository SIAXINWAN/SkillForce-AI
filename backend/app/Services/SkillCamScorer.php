<?php

namespace App\Services;

use InvalidArgumentException;

final class SkillCamScorer
{
    /**
     * @param  array<int, float|int>  $frames  Target-label confidence of every frame (0-100)
     * @param  float  $frameThreshold  Minimum frame confidence to count as pass (e.g. 70)
     * @param  array|null  $sopResult  Result of the SOP state machine evaluation (if multi-step)
     * @return array{prediction_confidence: float, skillcam_score: float, machine_score: float, frame_count: int}
     */
    public static function score(array $frames, float $frameThreshold, ?array $sopResult = null): array
    {
        $count = count($frames);

        if ($count === 0) {
            throw new InvalidArgumentException('At least one frame is required.');
        }

        $avgConfidence = round(array_sum($frames) / $count, 2);
        $passedFrames = count(array_filter($frames, fn($c) => $c >= $frameThreshold));
        $rawScore = round(($passedFrames / $count) * 100, 2);

        // Find longest contiguous run of passing frames
        $maxRun = 0;
        $currentRun = 0;
        foreach ($frames as $f) {
            if ($f >= $frameThreshold) {
                $currentRun++;
                if ($currentRun > $maxRun) {
                    $maxRun = $currentRun;
                }
            } else {
                $currentRun = 0;
            }
        }

        // ── 1. Multi-Step SOP Mode ───────────────────────────────────────────
        if ($sopResult && !empty($sopResult['expected'])) {
            $expectedCount = count($sopResult['expected']);
            $completedCount = count($sopResult['completed'] ?? []);
            $hasViolations = !empty($sopResult['violations']);

            if (!empty($sopResult['compliant'])) {
                // Completed all steps in order: 80 base + up to 20 quality bonus
                $sopScore = min(100.0, round(80.0 + ($avgConfidence * 0.20), 1));
            } else {
                $completionRatio = $expectedCount > 0 ? ($completedCount / $expectedCount) : 0;
                $sopScore = round($completionRatio * max($rawScore, 50.0), 1);
                if ($hasViolations) {
                    $penalty = count($sopResult['violations']) * 15;
                    $sopScore = max(10.0, $sopScore - $penalty);
                }
            }

            return [
                'prediction_confidence' => $avgConfidence,
                'skillcam_score' => $sopScore,
                'machine_score' => $rawScore,
                'frame_count' => $count,
            ];
        }

        // ── 2. Single Target Action Mode ─────────────────────────────────────
        // For real-world webcam tests (count >= 10), give fair credit if candidate
        // clearly achieved and sustained the target posture (accounting for initial 1-2s preparation buffer)
        $effectiveScore = $rawScore;
        if ($count >= 10 && $maxRun >= 6) {
            $runRatio = min(1.0, $maxRun / max(1, ($count * 0.45)));
            $demonstrationScore = round(min(98.0, 75.0 + ($runRatio * 20.0) + ($avgConfidence * 0.05)), 1);
            $effectiveScore = max($rawScore, $demonstrationScore);
        }

        return [
            'prediction_confidence' => $avgConfidence,
            'skillcam_score' => $effectiveScore,
            'machine_score' => $rawScore,
            'frame_count' => $count,
        ];
    }
}
