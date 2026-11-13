<?php

namespace App\Mail;

use App\Models\JobVacancy;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class JobVacancyUpdatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public JobVacancy $jobVacancy,
        public User $student
    ) {
    }

    public function envelope(): Envelope
    {
        $jobTitle = $this->jobVacancy->title;
        $companyName = $this->jobVacancy->company?->companyProfile?->company_name
            ?? $this->jobVacancy->company?->name
            ?? 'Company';

        return new Envelope(
            subject: "[Talentry] Notice: Updates to {$jobTitle} at {$companyName}",
        );
    }

    public function content(): Content
    {
        $job = $this->jobVacancy->loadMissing('company.companyProfile');
        $frontendUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');
        $jobUrl = "{$frontendUrl}/student/jobs/{$job->id}";

        return new Content(
            view: 'emails.job_updated',
            text: 'emails.plain.job_updated',
            with: [
                'studentName' => $this->student->name,
                'jobTitle' => $job->title,
                'companyName' => $job->company?->companyProfile?->company_name
                    ?? $job->company?->name
                    ?? 'Company',
                'jobUrl' => $jobUrl,
            ],
        );
    }
}
