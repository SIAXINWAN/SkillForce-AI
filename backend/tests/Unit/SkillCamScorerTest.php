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
}
