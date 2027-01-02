<?php

namespace App\Services;

final class JobMatchCalculator
{
    /**
     * @param  array<int, array{assessment_module_id: int, weight: int, is_required: bool}>  $modules
     * @param  array<int, float|null>  $scores  moduleId => skillcam_score; null means pending review
     */
    public static function isComplete(array $modules, array $scores): bool
    {
        foreach ($modules as $m) {
            $modId = $m['assessment_module_id'] ?? $m['id'] ?? null;
            if ($m['is_required'] && (! array_key_exists($modId, $scores) || $scores[$modId] === null)) {
                return false;
            }
        }

        return true;
    }

    /**
     * Weighted average of skillcam_score over all job modules.
     * Returns null when there are no modules, a required module has no result yet,
     * or any submitted result is still awaiting a score.
     * A missing optional module counts as 0.
     */
    public static function calculate(array $modules, array $scores): ?float
    {
        if (count($modules) === 0 || ! self::isComplete($modules, $scores)) {
            return null;
        }

        foreach ($scores as $score) {
            if ($score === null) {
                return null;
            }
        }

        $totalWeight = 0;
        $weighted = 0.0;

        foreach ($modules as $m) {
            $modId = $m['assessment_module_id'] ?? $m['id'] ?? null;
            $weight = max(1, (int) $m['weight']);
            $totalWeight += $weight;
            $weighted += $weight * ($scores[$modId] ?? 0.0);
        }

        return round($weighted / $totalWeight, 2);
    }
}
