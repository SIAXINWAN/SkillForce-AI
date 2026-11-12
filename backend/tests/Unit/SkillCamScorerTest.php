<?php

namespace Tests\Unit;

use App\Services\SkillCamScorer;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class SkillCamScorerTest extends TestCase
{
    public function test_all_frames_above_threshold(): void
    {
        $r = SkillCamScorer::score([90, 90, 90, 90, 90], 80);

        $this->assertSame(90.0, $r['prediction_confidence']);
        $this->assertSame(100.0, $r['skillcam_score']);
        $this->assertSame(5, $r['frame_count']);
    }

    public function test_mixed_frames(): void
    {
        $r = SkillCamScorer::score([100, 100, 50, 50], 80);

        $this->assertSame(75.0, $r['prediction_confidence']);
        $this->assertSame(50.0, $r['skillcam_score']);
    }

    public function test_threshold_boundary_is_inclusive(): void
    {
        $r = SkillCamScorer::score([80, 79.99], 80);

        $this->assertSame(50.0, $r['skillcam_score']);
    }

    public function test_empty_frames_throw(): void
    {
        $this->expectException(InvalidArgumentException::class);

        SkillCamScorer::score([], 80);
    }

    public function test_frequent_posture_oscillation_is_penalized_and_fails(): void
    {
        // 5 transitions back and forth: target (14) -> off (2) -> target (8) -> off (3) -> target (8) -> off (18)
        // Total 53 frames. Target frames = 30 (~56.6%).
        // Because of multiple posture breaks and ending in wrong action, must be severely penalized and fail (< 50)
        $frames = array_merge(
            array_fill(0, 14, 95.0),
            array_fill(0, 2, 20.0),
            array_fill(0, 8, 92.0),
            array_fill(0, 3, 15.0),
            array_fill(0, 8, 90.0),
            array_fill(0, 18, 10.0)
        );

        $r = SkillCamScorer::score($frames, 70.0);

        $this->assertLessThan(50.0, $r['skillcam_score'], 'Oscillating demonstration must fail');
    }

    public function test_steady_sustained_posture_passes(): void
    {
        // Preparation (4 frames) then solid continuous target hold (36 frames)
        // Total 40 frames. Target frames = 36 (90%).
        $frames = array_merge(
            array_fill(0, 4, 30.0),
            array_fill(0, 36, 95.0)
        );

        $r = SkillCamScorer::score($frames, 70.0);

        $this->assertGreaterThanOrEqual(80.0, $r['skillcam_score'], 'Steady demonstration must score high');
    }

    public function test_high_retention_candidate_is_protected_from_over_penalization(): void
    {
        // 40 frames total, 34 passing frames (85% retention).
        // Suffered 4 transitions due to minor adjustments (3+ transitions).
        // Protection umbrella caps penalty at 15 points, preventing unfair failure.
        $frames = [
            // 10 target, 2 off, 12 target, 2 off, 12 target, 2 off (34/40 = 85%)
            ...array_fill(0, 10, 90.0),
            ...array_fill(0, 2, 50.0),
            ...array_fill(0, 12, 90.0),
            ...array_fill(0, 2, 50.0),
            ...array_fill(0, 12, 90.0),
            ...array_fill(0, 2, 50.0),
        ];

        $r = SkillCamScorer::score($frames, 70.0);

        $this->assertGreaterThanOrEqual(70.0, $r['skillcam_score'], 'High retention candidate should still pass');
    }

    public function test_calibrated_sop_scoring(): void
    {
        $sopResult = [
            'expected' => ['Step 1', 'Step 2'],
            'completed' => ['Step 1', 'Step 2'],
            'compliant' => true,
            'violations' => [],
        ];

        // 80% avg confidence -> 60 + 80*0.4 = 92.0%
        $r = SkillCamScorer::score([80, 80, 80], 70.0, $sopResult);
        $this->assertSame(92.0, $r['skillcam_score']);

        // 50% avg confidence -> 60 + 50*0.4 = 80.0%
        $rLow = SkillCamScorer::score([50, 50], 70.0, $sopResult);
        $this->assertSame(80.0, $rLow['skillcam_score']);
    }
}
