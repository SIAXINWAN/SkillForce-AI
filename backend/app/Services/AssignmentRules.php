<?php

namespace App\Services;

use App\Models\OrderAssignment;

final class AssignmentRules
{
    // Statuses from which an assignment can still be edited or cancelled
    public const CANCELLABLE = ['assigned', 'in_progress', 'needs_correction'];

    // Statuses that count as the worker's current workload
    public const ACTIVE = ['assigned', 'in_progress', 'submitted', 'needs_correction'];

    // An assignment that was ever submitted has reviews or portfolio data and must not be hard-deleted
    public static function everSubmitted(OrderAssignment $assignment): bool
    {
        return $assignment->submitted_at !== null
            || in_array($assignment->status, ['submitted', 'approved', 'needs_correction'], true)
            || $assignment->reviews()->exists()
            || $assignment->progressLogs()->exists();
    }
}
