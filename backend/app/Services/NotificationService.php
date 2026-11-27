<?php

namespace App\Services;

use App\Mail\ApplicationStatusUpdatedMail;
use App\Mail\CandidateAssessmentCompletedMail;
use App\Mail\CandidateResumeUploadedMail;
use App\Mail\InterviewScheduledMail;
use App\Mail\JobVacancyUpdatedMail;
use App\Mail\NewApplicationReceivedMail;
use App\Mail\WorkplaceActivityMail;
use App\Models\Achievement;
use App\Models\Application;
use App\Models\ExpenseReceipt;
use App\Models\JobVacancy;
use App\Models\OrderAssignment;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class NotificationService
{
    private static function sendEmail(?string $recipientEmail, $mailable, string $context = 'notification'): void
    {
        if (empty($recipientEmail)) {
            return;
        }

        $sendNow = function () use ($recipientEmail, $mailable, $context) {
            try {
                Mail::to($recipientEmail)->send($mailable);
            } catch (\Throwable $e) {
                Log::warning("Failed to send {$context} email to {$recipientEmail}: " . $e->getMessage());
            }
        };

        if (app()->runningUnitTests()) {
            $sendNow();
        } else {
            dispatch($sendNow)->afterResponse();
        }
    }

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
        self::sendEmail($job->company->email, new NewApplicationReceivedMail($application), 'new application');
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
        self::sendEmail($job->company->email, new CandidateResumeUploadedMail($application), 'resume uploaded');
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
            self::sendEmail($job->company->email, new CandidateAssessmentCompletedMail($application), 'assessment completed');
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

        $mailable = $newStatus === 'interviewing'
            ? new InterviewScheduledMail($application, false)
            : new ApplicationStatusUpdatedMail(
                $application,
                $newStatus,
                $eventPayload['message'] ?? 'Your application status has been updated.'
            );

        self::sendEmail($student->email, $mailable, 'status update');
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

        self::sendEmail($student->email, new InterviewScheduledMail($application, true), 'interview update');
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
            self::sendEmail($student->email, new JobVacancyUpdatedMail($jobVacancy, $student, $changes), 'job updated');
        }
    }

    // =========================================================================
    // MODULE 4 & MODULE 5: WORKPLACE ASSIGNMENTS, REVIEWS, BADGES & EXPENSES
    // =========================================================================

    private static function frontendUrl(string $path): string
    {
        $base = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
        return "{$base}/" . ltrim($path, '/');
    }

    private static function dispatchWorkplaceNotification(
        ?Application $application,
        string $type,
        string $title,
        string $inAppMessage,
        bool $notifyStudent,
        bool $notifyCompany,
        ?int $changedBy,
        ?string $recipientEmail,
        string $greetingName,
        string $headline,
        string $emailBody,
        array $metaRows = [],
        ?string $actionLabel = null,
        ?string $actionPath = null
    ): void {
        if ($application) {
            $application->events()->create([
                'type' => $type,
                'title' => $title,
                'message' => $inAppMessage,
                'notify_student' => $notifyStudent,
                'notify_company' => $notifyCompany,
                'changed_by' => $changedBy,
            ]);
        }

        self::sendEmail(
            $recipientEmail,
            new WorkplaceActivityMail(
                "[Talentry] {$title}",
                $greetingName,
                $headline,
                $emailBody,
                $metaRows,
                $actionLabel,
                $actionPath ? self::frontendUrl($actionPath) : null
            ),
            "workplace ({$type})"
        );
    }

    /**
     * Module 4: Notify worker when company dispatches a new task assignment.
     */
    public static function notifyWorkerTaskAssigned(OrderAssignment $assignment): void
    {
        $assignment->loadMissing(['clientOrder.company.companyProfile', 'worker.student', 'worker.application']);
        $student = $assignment->worker?->student;
        $company = $assignment->clientOrder?->company;
        if (!$student) return;

        $companyName = $company?->companyProfile?->company_name ?? $company?->name ?? 'Employer';
        $taskTitle = $assignment->title ?: ($assignment->clientOrder?->title ?? "Assignment #{$assignment->id}");

        self::dispatchWorkplaceNotification(
            $assignment->worker?->application,
            'task_assigned',
            'New Task Assigned',
            "{$companyName} assigned you a new task: {$taskTitle}.",
            true,
            false,
            $company?->id,
            $student->email,
            $student->name,
            "You have been assigned a new workplace task by {$companyName}.",
            $assignment->details ?: 'Please review the task details and log your progress on Talentry.',
            [
                'Task' => $taskTitle,
                'Client Order' => $assignment->clientOrder?->title ?? '-',
                'Dispatch Date' => $assignment->dispatch_date?->format('d M Y') ?? '-',
            ],
            'View Task Details',
            "/student/tasks/{$assignment->id}"
        );
    }

    /**
     * Module 5: Notify company when worker submits completed task for review.
     */
    public static function notifyCompanyTaskSubmitted(OrderAssignment $assignment): void
    {
        $assignment->loadMissing(['clientOrder.company.companyProfile', 'worker.student', 'worker.application']);
        $student = $assignment->worker?->student;
        $company = $assignment->clientOrder?->company;
        if (!$company) return;

        $companyName = $company->companyProfile?->company_name ?? $company->name ?? 'Employer';
        $studentName = $student?->name ?? 'Worker';
        $taskTitle = $assignment->title ?: ($assignment->clientOrder?->title ?? "Assignment #{$assignment->id}");

        self::dispatchWorkplaceNotification(
            $assignment->worker?->application,
            'task_submitted',
            'Task Submitted for Review',
            "{$studentName} submitted completed work for {$taskTitle}.",
            false,
            true,
            $student?->id,
            $company->email,
            $companyName,
            "{$studentName} has submitted completed work for your review.",
            $assignment->student_notes ?: 'Please review the progress logs and proof files to approve or request revisions.',
            [
                'Worker' => $studentName,
                'Task' => $taskTitle,
                'Progress' => '100%',
            ],
            'Review Submission',
            '/company/reviews'
        );
    }

    /**
     * Module 5: Notify worker when company reviews a submitted task (approved or revision requested).
     */
    public static function notifyWorkerTaskReviewed(OrderAssignment $assignment, string $decision, string $feedback, ?int $rating = null): void
    {
        $assignment->loadMissing(['clientOrder.company.companyProfile', 'worker.student', 'worker.application']);
        $student = $assignment->worker?->student;
        $company = $assignment->clientOrder?->company;
        if (!$student) return;

        $companyName = $company?->companyProfile?->company_name ?? $company?->name ?? 'Employer';
        $taskTitle = $assignment->title ?: ($assignment->clientOrder?->title ?? "Assignment #{$assignment->id}");
        $isApproved = $decision === 'approved';
        $title = $isApproved ? "Task Approved" . ($rating ? " ({$rating}★)" : '') : 'Task Revision Requested';

        self::dispatchWorkplaceNotification(
            $assignment->worker?->application,
            $isApproved ? 'task_approved' : 'task_correction_requested',
            $title,
            $isApproved
                ? "{$companyName} approved your task \"{$taskTitle}\"" . ($rating ? " with a {$rating}/5 rating." : '.')
                : "{$companyName} requested corrections on \"{$taskTitle}\": {$feedback}",
            true,
            false,
            $company?->id,
            $student->email,
            $student->name,
            $isApproved ? "Great work! {$companyName} approved your task." : "{$companyName} requested a revision on your task.",
            $feedback,
            [
                'Task' => $taskTitle,
                'Decision' => $isApproved ? 'Approved' : 'Correction Requested',
                'Rating' => $rating ? "{$rating} / 5 ★" : '-',
            ],
            'Open Task',
            "/student/tasks/{$assignment->id}"
        );
    }

    /**
     * Module 5: Notify worker when company issues a badge or certificate.
     */
    public static function notifyWorkerBadgeIssued(Achievement $achievement): void
    {
        $achievement->loadMissing(['worker.student', 'worker.company.companyProfile', 'worker.application']);
        $student = $achievement->worker?->student;
        $company = $achievement->worker?->company;
        if (!$student) return;

        $companyName = $company?->companyProfile?->company_name ?? $company?->name ?? 'Employer';
        $typeLabel = ucfirst($achievement->type ?: 'badge');

        self::dispatchWorkplaceNotification(
            $achievement->worker?->application,
            'badge_issued',
            "New {$typeLabel} Earned",
            "{$companyName} awarded you a {$typeLabel}: {$achievement->title}.",
            true,
            false,
            $company?->id,
            $student->email,
            $student->name,
            "Congratulations! {$companyName} issued you a verified {$typeLabel}.",
            $achievement->description ?: 'This achievement is now added to your verifiable Talentry Digital Portfolio.',
            [
                'Title' => $achievement->title,
                'Type' => $typeLabel,
                'Issued By' => $companyName,
            ],
            'View Achievement',
            "/student/badges/{$achievement->id}"
        );
    }

    /**
     * Module 5: Notify company when worker submits an expense receipt claim.
     */
    public static function notifyCompanyReceiptSubmitted(ExpenseReceipt $receipt): void
    {
        $receipt->loadMissing(['assignment.clientOrder.company.companyProfile', 'assignment.worker.application', 'student']);
        $company = $receipt->assignment?->clientOrder?->company;
        $student = $receipt->student;
        if (!$company) return;

        $companyName = $company->companyProfile?->company_name ?? $company->name ?? 'Employer';
        $studentName = $student?->name ?? 'Worker';
        $amount = number_format((float) $receipt->amount, 2);

        self::dispatchWorkplaceNotification(
            $receipt->assignment?->worker?->application,
            'receipt_submitted',
            'New Expense Claim Submitted',
            "{$studentName} submitted an expense claim of RM {$amount} for {$receipt->assignment?->title}.",
            false,
            true,
            $student?->id,
            $company->email,
            $companyName,
            "{$studentName} submitted a new expense receipt for approval.",
            $receipt->description ?: 'Please inspect the uploaded receipt and approve or reject the claim.',
            [
                'Worker' => $studentName,
                'Amount' => "RM {$amount}",
                'Task' => $receipt->assignment?->title ?? '-',
            ],
            'Review Expense Claims',
            '/company/receipts'
        );
    }

    /**
     * Module 5: Notify worker when company approves, rejects, or pays an expense receipt.
     */
    public static function notifyWorkerReceiptUpdated(ExpenseReceipt $receipt, string $statusAction): void
    {
        $receipt->loadMissing(['assignment.clientOrder.company.companyProfile', 'assignment.worker.application', 'student']);
        $student = $receipt->student;
        $company = $receipt->assignment?->clientOrder?->company;
        if (!$student) return;

        $companyName = $company?->companyProfile?->company_name ?? $company?->name ?? 'Employer';
        $amount = number_format((float) $receipt->amount, 2);
        $statusLabel = ucfirst($statusAction);

        self::dispatchWorkplaceNotification(
            $receipt->assignment?->worker?->application,
            "receipt_{$statusAction}",
            "Expense Claim {$statusLabel}",
            "{$companyName} marked your RM {$amount} expense claim as {$statusAction}.",
            true,
            false,
            $company?->id,
            $student->email,
            $student->name,
            "Your expense claim (RM {$amount}) has been {$statusAction} by {$companyName}.",
            $receipt->company_notes ?: ($statusAction === 'paid' ? 'Your reimbursement payout has been processed.' : 'View your receipt details in your Talentry workspace.'),
            [
                'Amount' => "RM {$amount}",
                'Status' => $statusLabel,
                'Task' => $receipt->assignment?->title ?? '-',
            ],
            'View Receipt',
            "/student/receipts/{$receipt->id}"
        );
    }
}
