<?php

namespace Tests\Unit;

use App\Services\SopSequenceEvaluator;
use PHPUnit\Framework\TestCase;

class SopSequenceEvaluatorTest extends TestCase
{
    public function test_expected_steps_must_appear_in_sequence(): void
    {
        $result = SopSequenceEvaluator::evaluate(
            ['Wear gloves', 'Use soldering iron'],
            $this->timeline(['Use soldering iron', 'Wear gloves', 'Use soldering iron'])
        );

        $this->assertFalse($result['compliant']);
        $this->assertContains('SOP steps were performed out of required sequence', $result['violations']);
    }

    public function test_unrelated_observations_do_not_break_a_correct_sequence(): void
    {
        $result = SopSequenceEvaluator::evaluate(
            ['Wear gloves', 'Use soldering iron'],
            $this->timeline(['Wear gloves', 'Adjust camera', 'Use soldering iron'])
        );

        $this->assertTrue($result['compliant']);
        $this->assertSame(['Wear gloves', 'Use soldering iron'], $result['completed']);
        $this->assertSame([], $result['violations']);
    }

    private function timeline(array $labels): array
    {
        $timeline = [];
        $time = 0.0;
        foreach ($labels as $label) {
            for ($frame = 0; $frame < 3; $frame++) {
                $timeline[] = ['label' => $label, 't' => $time];
                $time += 0.1;
            }
        }

        return $timeline;
    }
}
