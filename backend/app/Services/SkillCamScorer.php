<?php

namespace App\Services;

use InvalidArgumentException;

final class SkillCamScorer
{
    /**
     * @param  array<int, float|int>  $frames  Target-label confidence of every frame (0-100)
     * @param  float  $frameThreshold  Minimum frame confidence to count as pass (e.g. 70)
     * @param  array|null  $sopResult  Result of the SOP state machine evaluation (if multi-step)
     * @return array{prediction_confidence: float, skillcam_score: float, frame_count: int}
     */
    public static function score(array $frames, float $frameThreshold, ?array $sopResult = null): array
    {
        $count = count($frames);

        if ($count === 0) {
            throw new InvalidArgumentException('At least one frame is required.');
        }

        $avgConfidence = round(array_sum($frames) / $count, 2);
        $passedFrames = count(array_filter($frames, fn($c) => $c >= $frameThreshold));
        $rawScore = round($passedFrames / $count * 100, 2);

        // Analyze active demonstration frames (top sustained demonstration)
        $sortedFrames = $frames;
        rsort($sortedFrames);
        $activeCount = max(3, (int) ceil($count * 0.5));
        $topFrames = array_slice($sortedFrames, 0, $activeCount);
        $topAvg = round(array_sum($topFrames) / $activeCount, 2);
        $topPassed = count(array_filter($topFrames, fn($c) => $c >= $frameThreshold));
        $consistencyRatio = $activeCount > 0 ? ($topPassed / $activeCount) : 0;

        // ── 1. Multi-Step SOP Mode ───────────────────────────────────────────
        if ($sopResult && !empty($sopResult['expected'])) {
            $expectedCount = count($sopResult['expected']);
            $completedCount = count($sopResult['completed'] ?? []);
            $hasViolations = !empty($sopResult['violations']);

            if (!empty($sopResult['compliant'])) {
                // Fully compliant with the required SOP order!
                // Award passing grade based on sequence completion (80%) + quality bonus (up to 18%)
                $finalScore = min(98.0, round(78.0 + ($topAvg * 0.20), 1));
                if ($topAvg >= 96.0 && !$hasViolations) {
                    $finalScore = min(100.0, round($topAvg, 1));
                }
            } else {
                // Partial completion or sequence violation
                $completionRatio = $expectedCount > 0 ? ($completedCount / $expectedCount) : 0;
                $stepExecutionScore = round(($topAvg * 0.6) + ($consistencyRatio * 40), 1);
                $finalScore = round($completionRatio * $stepExecutionScore, 1);
                if ($hasViolations) {
                    $penalty = count($sopResult['violations']) * 15;
                    $finalScore = max(10.0, $finalScore - $penalty);
                }
            }

            return [
                'prediction_confidence' => $topAvg,
                'skillcam_score' => $finalScore,
                'frame_count' => $count,
            ];
        }

        // ── 2. Single Target Action Mode (No SOP) ────────────────────────────
        // Balance demonstration quality (confidence level) with stability (consistency ratio)
        // so candidates receive realistic, nuanced scores (e.g. 84%, 91%) rather than a blunt 100%.
        $qualityScore = round(($topAvg * 0.6) + ($consistencyRatio * 100 * 0.4), 1);

        // Account for active demonstration proportion (supports early finish without penalty)
        $overallPassRatio = $count > 0 ? ($passedFrames / $count) : 0;
        $durationFactor = min(1.0, max(0.5, $overallPassRatio * 1.5));
        $finalScore = min(96.0, round($qualityScore * $durationFactor, 1));

        // Only truly near-flawless sustained high confidence reaches 98-100%
        if ($topAvg >= 95.0 && $consistencyRatio >= 0.95 && $count >= 8) {
            $finalScore = min(100.0, round($topAvg, 1));
        }

        return [
            'prediction_confidence' => max($avgConfidence, $topAvg),
            'skillcam_score' => $finalScore,
            'frame_count' => $count,
        ];
    }
}
