<?php

namespace App\Services;

final class OrderStatusCalculator
{
    /**
     * Derives the order status from its assignment statuses (cancelled assignments are ignored).
     * "cancelled" is never returned: an order is cancelled manually and stays cancelled.
     *
     * @param  string[]  $assignmentStatuses
     */
    public static function calculate(array $assignmentStatuses): string
    {
        $remaining = array_values(array_filter($assignmentStatuses, fn($s) => $s !== 'cancelled'));

        if (count($remaining) === 0) {
            return 'new';
        }

        $unique = array_unique($remaining);

        if (count($unique) === 1 && $unique[0] === 'approved') {
            return 'completed';
        }

        if (count($unique) === 1 && $unique[0] === 'assigned') {
            return 'assigned';
        }

        return 'in_progress';
    }
}
