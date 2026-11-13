<?php

namespace App\Services;

use App\Mail\ApplicationStatusUpdatedMail;
use App\Mail\CandidateAssessmentCompletedMail;
use App\Mail\CandidateResumeUploadedMail;
use App\Mail\InterviewScheduledMail;
use App\Mail\JobVacancyUpdatedMail;
use App\Mail\NewApplicationReceivedMail;
use App\Models\Application;
use App\Models\JobVacancy;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class NotificationService
{
    /**
     * Notify company when a student submits an application.
     */
    public static function notifyCompanyNewApplication(Application $application): void
    {
        $application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $student = $application->student;
        $job = $application->jobVacancy;

        if (!$job || !$job->company) {
            return;
        }

        // 1. In-app notification for company
        $application->events()->create([
            'type' => 'application_submitted',
            'title' => 'New Application Received',
            'message' => "{$student->name} applied for {$job->title}.",
            'notify_company' => true,
            'notify_student' => false,
            'changed_by' => $student->id,
        ]);

        // 2. Email notification to company
        if (!empty($job->company->email)) {
            try {
                Mail::to($job->company->email)->send(new NewApplicationReceivedMail($application));
            } catch (\Throwable $e) {
                Log::warning("Failed to send new application email to {$job->company->email}: " . $e->getMessage());
            }
        }
    }

    /**
     * Notify company when a student uploads or updates their resume.
     */
    public static function notifyCompanyResumeUploaded(Application $application): void
    {
        $application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $student = $application->student;
        $job = $application->jobVacancy;

        if (!$job || !$job->company) {
            return;
        }

        // 1. In-app notification for company
        $application->events()->create([
            'type' => 'resume_uploaded',
            'title' => 'Candidate Resume Uploaded',
            'message' => "{$student->name} uploaded a resume for {$job->title}.",
            'notify_company' => true,
            'notify_student' => false,
            'changed_by' => $student->id,
        ]);

        // 2. Email notification to company
        if (!empty($job->company->email)) {
            try {
                Mail::to($job->company->email)->send(new CandidateResumeUploadedMail($application));
            } catch (\Throwable $e) {
                Log::warning("Failed to send resume uploaded email to {$job->company->email}: " . $e->getMessage());
            }
        }
    }

    /**
     * Notify company when a student finishes all required skill assessments for a job.
     */
    public static function notifyCompanyAssessmentsCompleted(Application $application): void
    {
        $application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $student = $application->student;
        $job = $application->jobVacancy;

        if (!$job || !$job->company) {
            return;
        }

        $alreadyNotified = $application->events()
            ->where('type', 'assessments_completed')
            ->exists();

        $matchPercent = $application->job_match_percent !== null
            ? (int) round((float) $application->job_match_percent)
            : 0;

        // 1. In-app notification for company (only if not already created)
        if (!$alreadyNotified) {
            $application->events()->create([
                'type' => 'assessments_completed',
                'title' => 'Skill Assessment Completed',
                'message' => "{$student->name} has completed all practical assessments for {$job->title} ({$matchPercent}% match score).",
                'notify_company' => true,
                'notify_student' => false,
                'changed_by' => $student->id,
            ]);

            // 2. Email notification to company
            if (!empty($job->company->email)) {
                try {
                    Mail::to($job->company->email)->send(new CandidateAssessmentCompletedMail($application));
                } catch (\Throwable $e) {
                    Log::warning("Failed to send assessment completed email to {$job->company->email}: " . $e->getMessage());
                }
            }
        }
    }

    /**
     * Notify student of status change.
     */
    public static function notifyStudentStatusChange(Application $application, string $newStatus, array $eventPayload): void
    {
        $application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $student = $application->student;

        if (!$student || empty($student->email)) {
            return;
        }

        // Only send email if this status change notifies the student
        if (empty($eventPayload['notify_student'])) {
            return;
        }

        try {
            if ($newStatus === 'interviewing') {
                Mail::to($student->email)->send(new InterviewScheduledMail($application, false));
            } else {
                Mail::to($student->email)->send(new ApplicationStatusUpdatedMail(
                    $application,
                    $newStatus,
                    $eventPayload['message'] ?? 'Your application status has been updated.'
                ));
            }
        } catch (\Throwable $e) {
            Log::warning("Failed to send status update email to {$student->email}: " . $e->getMessage());
        }
    }

    /**
     * Notify student of interview reschedule / details update.
     */
    public static function notifyStudentInterviewUpdated(Application $application): void
    {
        $application->loadMissing(['student', 'jobVacancy.company.companyProfile']);
        $student = $application->student;

        if (!$student || empty($student->email)) {
            return;
        }

        try {
            Mail::to($student->email)->send(new InterviewScheduledMail($application, true));
        } catch (\Throwable $e) {
            Log::warning("Failed to send interview update email to {$student->email}: " . $e->getMessage());
        }
    }

    /**
     * Notify all applied students when a job vacancy or its assessment requirements are updated.
     */
    public static function notifyStudentsJobUpdated(JobVacancy $jobVacancy, array $changes = []): void
    {
        $jobVacancy->loadMissing(['applications.student', 'company.companyProfile']);
        $companyName = $jobVacancy->company?->companyProfile?->company_name
            ?? $jobVacancy->company?->name
            ?? 'The employer';

        $details = !empty($changes)
            ? implode('; ', $changes)
            : 'job details or assessment requirements';

        $inAppMessage = "{$companyName} updated {$jobVacancy->title}: {$details}.";

        foreach ($jobVacancy->applications as $application) {
            $student = $application->student;
            if (!$student) {
                continue;
            }

            // 1. In-app notification
            $application->events()->create([
                'type' => 'job_updated',
                'title' => 'Job Vacancy Updated',
                'message' => $inAppMessage,
                'notify_student' => true,
                'notify_company' => false,
            ]);

            // 2. Email notification
            if (!empty($student->email)) {
                try {
                    Mail::to($student->email)->send(new JobVacancyUpdatedMail($jobVacancy, $student, $changes));
                } catch (\Throwable $e) {
                    Log::warning("Failed to send job updated email to {$student->email}: " . $e->getMessage());
                }
            }
        }
    }
}
