<?php

namespace App\Mail;

use App\Models\Application;
use Carbon\Carbon;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InterviewScheduledMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Application $application,
        public bool $isReschedule = false
    ) {
    }

    public function envelope(): Envelope
    {
        $jobTitle = $this->application->jobVacancy?->title ?? 'Position';
        $companyName = $this->application->jobVacancy?->company?->companyProfile?->company_name
            ?? $this->application->jobVacancy?->company?->name
            ?? 'Company';

        $action = $this->isReschedule ? 'Interview Rescheduled' : 'Interview Invitation';

        return new Envelope(
            subject: "[Talentry] {$action}: {$jobTitle} at {$companyName}",
        );
    }

    public function content(): Content
    {
        $app = $this->application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        $applicationUrl = "{$frontendUrl}/student/applications/{$app->id}";

        $formattedTime = $app->interview_at
            ? Carbon::parse($app->interview_at)->setTimezone('Asia/Kuala_Lumpur')->format('l, F j, Y \a\t g:i A') . ' (Malaysia Time, GMT+8)'
            : 'To be confirmed';

        return new Content(
            view: 'emails.interview_scheduled',
            text: 'emails.plain.interview_scheduled',
            with: [
                'studentName' => $app->student?->name ?? 'Candidate',
                'jobTitle' => $app->jobVacancy?->title ?? 'Position',
                'companyName' => $app->jobVacancy?->company?->companyProfile?->company_name
                    ?? $app->jobVacancy?->company?->name
                    ?? 'Company',
                'interviewAt' => $formattedTime,
                'interviewDetails' => $app->interview_details,
                'isReschedule' => $this->isReschedule,
                'applicationUrl' => $applicationUrl,
            ],
        );
    }
}
