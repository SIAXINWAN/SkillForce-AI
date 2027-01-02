<?php

namespace Tests\Feature;

use App\Mail\ApplicationStatusUpdatedMail;
use App\Mail\CandidateAssessmentCompletedMail;
use App\Mail\CandidateResumeUploadedMail;
use App\Mail\InterviewScheduledMail;
use App\Mail\JobVacancyUpdatedMail;
use App\Mail\NewApplicationReceivedMail;
use App\Models\Application;
use App\Models\ApplicationEvent;
use App\Models\CompanyProfile;
use App\Models\JobVacancy;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NotificationAndEmailTest extends TestCase
{
    use RefreshDatabase;

    private User $company;
    private User $student;
    private JobVacancy $job;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();

        $this->company = User::create([
            'name' => 'Demo Electrical Co',
            'email' => 'fightillendx7@gmail.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);

        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'Demo Electrical Sdn Bhd',
            'industry' => 'Electrical Engineering',
        ]);

        $this->student = User::create([
            'name' => 'Happy Sia',
            'email' => 'happysia7@gmail.com',
            'password' => Hash::make('password'),
            'role' => 'student',
            'status' => 'active',
        ]);

        StudentProfile::create([
            'user_id' => $this->student->id,
            'institution' => 'TVET College',
            'programme' => 'Electrical Installation',
        ]);

        $this->job = JobVacancy::create([
            'company_id' => $this->company->id,
            'title' => 'Electrical Technician Apprentice',
            'description' => 'Hands-on wiring role',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(30)->format('Y-m-d'),
        ]);
    }

    public function test_student_application_notifies_company_in_app_and_via_email(): void
    {
        $response = $this->actingAs($this->student, 'sanctum')->postJson("/api/student/jobs/{$this->job->id}/apply", [
            'cover_note' => 'I have 2 years of wiring experience.',
        ]);

        $response->assertStatus(201);
        $app = Application::first();
        $this->assertNotNull($app);

        // Check in-app event for company
        $this->assertDatabaseHas('application_events', [
            'application_id' => $app->id,
            'type' => 'application_submitted',
            'notify_company' => true,
            'notify_student' => false,
        ]);

        // Check email sent to company
        Mail::assertQueued(NewApplicationReceivedMail::class, function ($mail) {
            return $mail->hasTo('fightillendx7@gmail.com');
        });
    }

    public function test_company_can_view_and_mark_notifications_as_read(): void
    {
        $app = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
        ]);

        $event = ApplicationEvent::create([
            'application_id' => $app->id,
            'type' => 'application_submitted',
            'title' => 'New Application',
            'message' => 'Candidate applied.',
            'notify_company' => true,
            'notify_student' => false,
        ]);

        // 1. Check unread count
        $countRes = $this->actingAs($this->company, 'sanctum')->getJson('/api/company/notifications/unread-count');
        $countRes->assertOk();
        $countRes->assertJsonPath('data.count', 1);

        // 2. Mark read
        $markRes = $this->actingAs($this->company, 'sanctum')->postJson("/api/company/notifications/{$event->id}/read");
        $markRes->assertOk();

        $this->assertNotNull($event->fresh()->company_read_at);

        // 3. Check unread count is 0
        $countRes2 = $this->actingAs($this->company, 'sanctum')->getJson('/api/company/notifications/unread-count');
        $countRes2->assertOk();
        $countRes2->assertJsonPath('data.count', 0);
    }

    public function test_candidate_assessments_completed_notifies_company(): void
    {
        $app = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'job_match_percent' => 88.5,
        ]);

        NotificationService::notifyCompanyAssessmentsCompleted($app);

        $this->assertDatabaseHas('application_events', [
            'application_id' => $app->id,
            'type' => 'assessments_completed',
            'notify_company' => true,
        ]);

        Mail::assertQueued(CandidateAssessmentCompletedMail::class, function ($mail) {
            return $mail->hasTo('fightillendx7@gmail.com');
        });
    }

    public function test_company_shortlisting_notifies_student_via_email(): void
    {
        $app = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
        ]);

        $response = $this->actingAs($this->company, 'sanctum')->patchJson("/api/company/applications/{$app->id}/status", [
            'status' => 'shortlisted',
        ]);

        $response->assertOk();

        Mail::assertQueued(ApplicationStatusUpdatedMail::class, function ($mail) {
            return $mail->hasTo('happysia7@gmail.com');
        });
    }

    public function test_company_scheduling_interview_sends_interview_email_with_details(): void
    {
        $app = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'shortlisted',
        ]);

        $futureDate = now()->addDays(3)->setTime(14, 0)->toIso8601String();

        $response = $this->actingAs($this->company, 'sanctum')->patchJson("/api/company/applications/{$app->id}/status", [
            'status' => 'interviewing',
            'interview_at' => $futureDate,
            'interview_details' => 'Google Meet Link: https://meet.google.com/abc-defg-hij. Please bring electrical tool portfolio.',
        ]);

        $response->assertOk();

        Mail::assertQueued(InterviewScheduledMail::class, function ($mail) {
            return $mail->hasTo('happysia7@gmail.com');
        });
    }

    public function test_updating_job_vacancy_notifies_applied_students(): void
    {
        Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
        ]);

        $response = $this->actingAs($this->company, 'sanctum')->putJson("/api/company/jobs/{$this->job->id}", [
            'title' => 'Senior Electrical Technician Apprentice',
            'description' => 'Updated description with high voltage safety.',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(45)->format('Y-m-d'),
        ]);

        $response->assertOk();

        $this->assertDatabaseHas('application_events', [
            'type' => 'job_updated',
            'notify_student' => true,
        ]);

        Mail::assertQueued(JobVacancyUpdatedMail::class, function ($mail) {
            return $mail->hasTo('happysia7@gmail.com');
        });
    }

    public function test_uploading_resume_later_notifies_company(): void
    {
        Storage::fake('local');

        $app = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
        ]);

        $file = UploadedFile::fake()->create('my_resume.pdf', 100, 'application/pdf');

        $response = $this->actingAs($this->student, 'sanctum')->postJson("/api/student/applications/{$app->id}/resume", [
            'resume' => $file,
        ]);

        $response->assertOk();

        $this->assertDatabaseHas('application_events', [
            'application_id' => $app->id,
            'type' => 'resume_uploaded',
            'notify_company' => true,
        ]);

        Mail::assertQueued(CandidateResumeUploadedMail::class, function ($mail) {
            return $mail->hasTo('fightillendx7@gmail.com');
        });
    }
}
