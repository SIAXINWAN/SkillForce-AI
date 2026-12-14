<?php

namespace App\Services;

use InvalidArgumentException;

final class SkillCamScorer
{
    /**
     * @param  array<int, float|int>  $frames  Target-label confidence of every frame (0-100)
     * @param  float  $frameThreshold  Minimum frame confidence to count as pass (e.g. 70)
     * @param  array|null  $sopResult  Result of the SOP state machine evaluation (if multi-step)
     * @return array{prediction_confidence: float, skillcam_score: float, machine_score: float, frame_count: int, scoring_diagnostic: array<string, mixed>}
     */
    public static function score(array $frames, float $frameThreshold, ?array $sopResult = null): array
    {
        $count = count($frames);

        if ($count === 0) {
            throw new InvalidArgumentException('At least one frame is required.');
        }

        $avgConfidence = round(array_sum($frames) / $count, 2);
        $passedFrames = count(array_filter($frames, fn ($confidence) => $confidence >= $frameThreshold));
        $frameMatchPercent = round(($passedFrames / $count) * 100, 2);

        $maxRun = 0;
        $currentRun = 0;
        $currentRunValues = [];
        $longestRunValues = [];
        foreach ($frames as $confidence) {
            if ($confidence >= $frameThreshold) {
                $currentRun++;
                $currentRunValues[] = $confidence;
                if ($currentRun > $maxRun) {
                    $maxRun = $currentRun;
                    $longestRunValues = $currentRunValues;
                }
            } else {
                $currentRun = 0;
                $currentRunValues = [];
            }
        }

        $longestRunConfidence = $longestRunValues === []
            ? 0.0
            : round(array_sum($longestRunValues) / count($longestRunValues), 2);

        // Sequence SOPs are scored on required-step completion/order, with visual confidence as quality.
        if ($sopResult && ! empty($sopResult['expected'])) {
            $expectedCount = count($sopResult['expected']);
            $completedCount = count($sopResult['completed'] ?? []);
            $isCompliant = (bool) ($sopResult['compliant'] ?? false);
            $hasViolations = ! empty($sopResult['violations']);

            if ($isCompliant) {
                $score = min(100.0, round(60.0 + ($avgConfidence * 0.40), 1));
            } else {
                $completionRatio = $completedCount / max(1, $expectedCount);
                $score = round($completionRatio * max($frameMatchPercent, 50.0), 1);
                if ($hasViolations) {
                    $score = max(10.0, $score - (count($sopResult['violations']) * 15));
                }
            }

            return [
                'prediction_confidence' => $avgConfidence,
                'skillcam_score' => $score,
                'machine_score' => $score,
                'frame_count' => $count,
                'scoring_diagnostic' => [
                    'assessment_type' => 'sop_sequence',
                    'completion_detected' => $isCompliant,
                    'completion_score' => round(($completedCount / max(1, $expectedCount)) * 100, 1),
                    'stability_score' => $avgConfidence,
                    'longest_stable_frames' => $maxRun,
                    'frame_match_percent' => $frameMatchPercent,
                    'summary' => $isCompliant
                        ? 'All required steps were detected in the required order. Score also reflects visual confidence.'
                        : 'One or more required steps were missing or out of order; a high frame-confidence score does not override this sequence gate.',
                ],
            ];
        }

        // A single clear target frame can establish a single-action demonstration.
        // Continuity is measured separately as stability, not used as a completion gate.
        $completionDetected = $maxRun >= 1;
        $completionScore = $completionDetected ? 100.0 : 0.0;
        $stabilityWindowFrames = min(6, $count); // Up to three seconds of stable evidence.
        $stabilityScore = round(min(100.0, ($maxRun / max(1, $stabilityWindowFrames)) * 100.0), 1);
        $score = round(min(100.0, ($completionScore * 0.55) + ($longestRunConfidence * 0.30) + ($stabilityScore * 0.15)), 1);
        $stableSeconds = round(max(0, $maxRun - 1) * 0.5, 1);
        $completionContribution = round($completionScore * 0.55, 2);
        $confidenceContribution = round($longestRunConfidence * 0.30, 2);
        $stabilityContribution = round($stabilityScore * 0.15, 2);

        return [
            'prediction_confidence' => $avgConfidence,
            'skillcam_score' => $score,
            'machine_score' => $score,
            'frame_count' => $count,
            'scoring_diagnostic' => [
                'assessment_type' => 'single_action',
                'completion_detected' => $completionDetected,
                'completion_score' => $completionScore,
                'stability_score' => $stabilityScore,
                'longest_stable_frames' => $maxRun,
                'longest_stable_seconds' => $stableSeconds,
                'run_confidence' => $longestRunConfidence,
                'frame_match_percent' => $frameMatchPercent,
                'formula' => [
                    'completion' => ['score' => $completionScore, 'weight' => 0.55, 'contribution' => $completionContribution],
                    'recognition_confidence' => ['score' => $longestRunConfidence, 'weight' => 0.30, 'contribution' => $confidenceContribution],
                    'stability' => ['score' => $stabilityScore, 'weight' => 0.15, 'contribution' => $stabilityContribution],
                    'total' => round($completionContribution + $confidenceContribution + $stabilityContribution, 2),
                ],
                'summary' => $completionDetected
                    ? sprintf('Action detected in the sampled frames; the longest continuous recognition lasted %.1f seconds. Continuity affects stability, not completion.', $stableSeconds)
                    : 'The target action was not detected in any sampled frame, so completion was not confirmed.',
            ],
        ];
    }
}
