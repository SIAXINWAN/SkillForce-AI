<?php

namespace App\Mail;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class CandidateAssessmentCompletedMail extends Mailable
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
            subject: "[Talentry] Assessment Completed: {$studentName} - {$jobTitle}",
        );
    }

    public function content(): Content
    {
        $app = $this->application->loadMissing(['student', 'jobVacancy.company.companyProfile', 'jobVacancy.assessmentModules']);
        $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        $applicationUrl = "{$frontendUrl}/company/applications/{$app->id}";

        $modulesCount = $app->jobVacancy?->assessmentModules?->count() ?? 1;
        $matchScore = $app->job_match_percent !== null ? (int) round((float) $app->job_match_percent) : 0;

        return new Content(
            view: 'emails.assessment_completed',
            text: 'emails.plain.assessment_completed',
            with: [
                'companyName' => $app->jobVacancy?->company?->companyProfile?->company_name
                    ?? $app->jobVacancy?->company?->name
                    ?? 'Employer',
                'jobTitle' => $app->jobVacancy?->title ?? 'Position',
                'studentName' => $app->student?->name ?? 'Candidate',
                'modulesCount' => $modulesCount,
                'matchScore' => $matchScore,
                'applicationUrl' => $applicationUrl,
            ],
        );
    }
}
