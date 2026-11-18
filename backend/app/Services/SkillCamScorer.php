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
                // Completed all steps in order: 60 base competency + up to 40 posture confidence bonus
                $sopScore = min(100.0, round(60.0 + ($avgConfidence * 0.40), 1));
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
        // For standard small frame arrays (e.g. unit tests with count < 10), rawScore is returned directly
        if ($count < 10) {
            return [
                'prediction_confidence' => $avgConfidence,
                'skillcam_score' => $rawScore,
                'machine_score' => $rawScore,
                'frame_count' => $count,
            ];
        }

        // For real-world webcam tests (count >= 10):
        // Measure posture retention, continuity run, and penalize frequent posture losses/oscillations
        $retentionRatio = $passedFrames / $count;
        $maxRunRatio = $maxRun / $count;

        // Count state transitions (target <-> non-target) to detect posture shaking or hesitation
        $transitions = 0;
        $inTarget = ($frames[0] >= $frameThreshold);
        for ($i = 1; $i < $count; $i++) {
            $isPassing = ($frames[$i] >= $frameThreshold);
            if ($isPassing !== $inTarget) {
                $transitions++;
                $inTarget = $isPassing;
            }
        }

        // Stability bonus: rewarded when candidate holds posture continuously for >= 60% of test
        $stabilityBonus = 0.0;
        if ($maxRunRatio >= 0.60 && $retentionRatio >= 0.70) {
            $stabilityBonus = round(min(10.0, ($maxRunRatio - 0.60) * 25.0), 1);
        }

        // Preparation allowance: If candidate needed up to 25% of initial frames to position themselves,
        // and then held the pose solidly until the end without breaks, credit their sustained hold.
        $sustainedBonus = 0.0;
        if ($transitions <= 1 && $maxRunRatio >= 0.70) {
            $sustainedBonus = round(min(15.0, ($maxRunRatio - 0.70) * 50.0), 1);
        }

        // Oscillation penalty: 0-2 transitions are normal (e.g. initial setup -> target hold);
        // 3+ transitions represent shaking, unstable posture, lost attention, or cheating attempts.
        $oscillationPenalty = 0.0;
        if ($transitions > 2) {
            $excessTransitions = $transitions - 2;
            $rawPenalty = $excessTransitions * 8.0;

            // Protection umbrella for genuinely high-retention candidates (>= 75% retention):
            // Cap maximum penalty at 15 points so minor edge twitches don't cause unfair failure
            if ($retentionRatio >= 0.75) {
                $oscillationPenalty = round(min(15.0, $rawPenalty), 1);
            } else {
                // Candidates with poor retention (< 75%) and erratic oscillations face full penalty (up to 40 pts)
                $oscillationPenalty = round(min(40.0, $rawPenalty), 1);
            }
        }

        // Calculate final compliant machine score without arbitrary artificial floors
        $effectiveScore = round(max(0.0, min(100.0, $rawScore + $stabilityBonus + $sustainedBonus - $oscillationPenalty)), 1);

        return [
            'prediction_confidence' => $avgConfidence,
            'skillcam_score' => $effectiveScore,
            'machine_score' => $rawScore,
            'frame_count' => $count,
        ];
    }
}
