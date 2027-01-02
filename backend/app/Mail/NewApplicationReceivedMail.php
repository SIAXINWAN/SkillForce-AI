<?php

namespace App\Mail;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class NewApplicationReceivedMail extends Mailable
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
            subject: "[Talentry] New Application: {$studentName} applied for {$jobTitle}",
        );
    }

    public function content(): Content
    {
        $app = $this->application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        $applicationUrl = "{$frontendUrl}/company/applications/{$app->id}";

        return new Content(
            view: 'emails.new_application',
            text: 'emails.plain.new_application',
            with: [
                'companyName' => $app->jobVacancy?->company?->companyProfile?->company_name
                    ?? $app->jobVacancy?->company?->name
                    ?? 'Employer',
                'jobTitle' => $app->jobVacancy?->title ?? 'Position',
                'studentName' => $app->student?->name ?? 'Candidate',
                'studentEmail' => $app->student?->email ?? '',
                'coverNote' => $app->cover_note,
                'hasResume' => !empty($app->resume_path),
                'applicationUrl' => $applicationUrl,
            ],
        );
    }
}
