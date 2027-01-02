<?php

namespace App\Mail;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ApplicationStatusUpdatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Application $application,
        public string $status,
        public string $statusMessage
    ) {
    }

    public function envelope(): Envelope
    {
        $jobTitle = $this->application->jobVacancy?->title ?? 'Position';
        $companyName = $this->application->jobVacancy?->company?->companyProfile?->company_name
            ?? $this->application->jobVacancy?->company?->name
            ?? 'Company';

        $subject = match ($this->status) {
            'shortlisted' => "[Talentry] Application Shortlisted: {$jobTitle} at {$companyName}",
            'hired' => "[Talentry] Congratulations! Job Offer for {$jobTitle} at {$companyName}",
            'rejected' => "[Talentry] Application Update: {$jobTitle} at {$companyName}",
            default => "[Talentry] Application Status Update: {$jobTitle}",
        };

        return new Envelope(subject: $subject);
    }

    public function content(): Content
    {
        $app = $this->application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        $applicationUrl = "{$frontendUrl}/student/applications/{$app->id}";

        return new Content(
            view: 'emails.status_updated',
            text: 'emails.plain.status_updated',
            with: [
                'studentName' => $app->student?->name ?? 'Student',
                'jobTitle' => $app->jobVacancy?->title ?? 'Position',
                'companyName' => $app->jobVacancy?->company?->companyProfile?->company_name
                    ?? $app->jobVacancy?->company?->name
                    ?? 'Company',
                'status' => $this->status,
                'statusMessage' => $this->statusMessage,
                'applicationUrl' => $applicationUrl,
            ],
        );
    }
}
