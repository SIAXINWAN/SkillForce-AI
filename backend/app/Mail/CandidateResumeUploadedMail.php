<?php

namespace App\Mail;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class CandidateResumeUploadedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Application $application)
    {
    }

    public function envelope(): Envelope
    {
        $jobTitle = $this->application->jobVacancy?->title ?? 'Position';
        $studentName = $this->application->student?->name ?? 'Candidate';

        return new Envelope(
            subject: "[Talentry] Candidate Resume Uploaded: {$studentName} - {$jobTitle}",
        );
    }

    public function content(): Content
    {
        $app = $this->application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        $applicationUrl = "{$frontendUrl}/company/applications/{$app->id}";

        return new Content(
            view: 'emails.resume_uploaded',
            text: 'emails.plain.resume_uploaded',
            with: [
                'companyName' => $app->jobVacancy?->company?->companyProfile?->company_name
                    ?? $app->jobVacancy?->company?->name
                    ?? 'Employer',
                'jobTitle' => $app->jobVacancy?->title ?? 'Position',
                'studentName' => $app->student?->name ?? 'Candidate',
                'resumeFileName' => $app->resume_original_name ?? 'resume.pdf',
                'applicationUrl' => $applicationUrl,
            ],
        );
    }
}
