<?php

namespace Tests\Unit;

use App\Services\OrderStatusCalculator;
use PHPUnit\Framework\TestCase;

class OrderStatusCalculatorTest extends TestCase
{
    public function test_no_assignments_is_new(): void
    {
        $this->assertSame('new', OrderStatusCalculator::calculate([]));
    }

    public function test_only_cancelled_assignments_is_new(): void
    {
        $this->assertSame('new', OrderStatusCalculator::calculate(['cancelled', 'cancelled']));
    }

    public function test_all_assigned(): void
    {
        $this->assertSame('assigned', OrderStatusCalculator::calculate(['assigned', 'assigned']));
    }

    public function test_all_approved_is_completed(): void
    {
        $this->assertSame('completed', OrderStatusCalculator::calculate(['approved', 'approved']));
    }

    public function test_cancelled_assignments_are_ignored(): void
    {
        $this->assertSame('completed', OrderStatusCalculator::calculate(['approved', 'cancelled']));
        $this->assertSame('assigned', OrderStatusCalculator::calculate(['assigned', 'cancelled']));
    }

    public function test_mixed_statuses_are_in_progress(): void
    {
        $this->assertSame('in_progress', OrderStatusCalculator::calculate(['assigned', 'approved']));
        $this->assertSame('in_progress', OrderStatusCalculator::calculate(['submitted']));
        $this->assertSame('in_progress', OrderStatusCalculator::calculate(['needs_correction', 'assigned']));
        $this->assertSame('in_progress', OrderStatusCalculator::calculate(['in_progress']));
    }
}
