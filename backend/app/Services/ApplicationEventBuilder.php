<?php

namespace App\Services;

final class ApplicationEventBuilder
{
    /**
     * Event created when the status of an application changes. Returns null when it did not change.
     * pending and hold_kiv are internal only: the student is not notified.
     * Messages never contain times (the frontend shows them in the user's time zone).
     *
     * @return array{title: string, message: string, notify_student: bool}|null
     */
    public static function forStatusChange(?string $from, string $to, string $jobTitle, string $companyName): ?array
    {
        if ($from === $to) {
            return null;
        }

        return match ($to) {
            'shortlisted' => self::make(
                'Shortlisted',
                "You have been shortlisted for {$jobTitle} at {$companyName}.",
                true
            ),
            'interviewing' => self::make(
                'Interview scheduled',
                "{$companyName} would like to interview you for {$jobTitle}. Open your application to see the date, time and details.",
                true
            ),
            'hired' => self::make(
                'You are hired',
                "Congratulations! {$companyName} has hired you for {$jobTitle}. Your tasks will appear under My Tasks.",
                true
            ),
            'rejected' => self::make(
                'Application update',
                "Thank you for applying for {$jobTitle} at {$companyName}. You were not selected this time.",
                true
            ),
            default => self::make('Status changed', "Status changed to {$to}.", false),
        };
    }

    /** @return array{title: string, message: string, notify_student: bool} */
    public static function forInterviewUpdate(string $jobTitle, string $companyName): array
    {
        return self::make(
            'Interview updated',
            "The interview for {$jobTitle} at {$companyName} was updated. Open your application to see the new date, time and details.",
            true
        );
    }

    private static function make(string $title, string $message, bool $notify): array
    {
        return ['title' => $title, 'message' => $message, 'notify_student' => $notify];
    }
}
