<?php

namespace Tests\Unit;

use App\Services\JobMatchCalculator;
use PHPUnit\Framework\TestCase;

class JobMatchCalculatorTest extends TestCase
{
    private function module(int $id, int $weight, bool $required): array
    {
        return ['assessment_module_id' => $id, 'weight' => $weight, 'is_required' => $required];
    }

    public function test_weighted_average(): void
    {
        $modules = [$this->module(1, 2, true), $this->module(2, 1, true)];

        $this->assertSame(80.0, JobMatchCalculator::calculate($modules, [1 => 90.0, 2 => 60.0]));
    }

    public function test_missing_required_module_gives_null(): void
    {
        $modules = [$this->module(1, 1, true), $this->module(2, 1, true)];

        $this->assertFalse(JobMatchCalculator::isComplete($modules, [1 => 100.0]));
        $this->assertNull(JobMatchCalculator::calculate($modules, [1 => 100.0]));
    }

    public function test_missing_optional_module_counts_as_zero(): void
    {
        $modules = [$this->module(1, 1, true), $this->module(2, 1, false)];

        $this->assertTrue(JobMatchCalculator::isComplete($modules, [1 => 100.0]));
        $this->assertSame(50.0, JobMatchCalculator::calculate($modules, [1 => 100.0]));
    }

    public function test_pending_manual_review_is_submitted_but_does_not_produce_a_match_score(): void
    {
        $modules = [$this->module(1, 1, true)];
        $scores = [1 => null];

        $this->assertTrue(JobMatchCalculator::isComplete($modules, $scores));
        $this->assertNull(JobMatchCalculator::calculate($modules, $scores));
    }

    public function test_job_without_modules_gives_null(): void
    {
        $this->assertTrue(JobMatchCalculator::isComplete([], []));
        $this->assertNull(JobMatchCalculator::calculate([], []));
    }
}
