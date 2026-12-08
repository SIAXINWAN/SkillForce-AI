<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\CompanyProfile;
use App\Models\JobVacancy;
use App\Models\StudentProfile;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class M2JobApplicationAndReviewTest extends TestCase
{
    use RefreshDatabase;

    private User $company;
    private User $student;
    private JobVacancy $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::create([
            'name' => 'SolarTech Engineering',
            'email' => 'solartech@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'SolarTech Engineering',
            'industry' => 'Renewable Energy',
            'address' => 'Technology Park Malaysia',
            'phone' => '0388889999',
            'description' => 'Solar panel installers and maintenance engineers.',
        ]);

        $this->student = User::create([
            'name' => 'Alex Wong',
            'email' => 'alex@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student->id,
            'phone' => '0123334444',
            'institution' => 'IKBN TVET College',
            'programme' => 'Solar PV & Electrical',
        ]);

        $this->job = JobVacancy::create([
            'company_id' => $this->company->id,
            'title' => 'Junior Solar Technician',
            'description' => 'Install solar panels and perform diagnostic testing.',
            'requirements' => 'Basic multimeter and wiring understanding.',
            'employment_type' => 'full_time',
            'location' => 'Kuala Lumpur',
            'status' => 'open',
        ]);
    }

    public function test_01_student_can_browse_open_jobs_and_filter(): void
    {
        Sanctum::actingAs($this->student);

        // Browse all jobs
        $response = $this->getJson('/api/student/jobs');
        $response->assertOk()
            ->assertJsonPath('data.items.0.title', 'Junior Solar Technician')
            ->assertJsonPath('data.items.0.has_applied', false);

        // Filter with search
        $searchResponse = $this->getJson('/api/student/jobs?search=Solar');
        $searchResponse->assertOk()
            ->assertJsonCount(1, 'data.items');

        // Filter with non-matching search
        $emptyResponse = $this->getJson('/api/student/jobs?search=Dentist');
        $emptyResponse->assertOk()
            ->assertJsonCount(0, 'data.items');
    }

    public function test_student_can_search_jobs_by_company_display_name(): void
    {
        CompanyProfile::where('user_id', $this->company->id)
            ->update(['company_name' => 'Solar Brand Name']);

        Sanctum::actingAs($this->student);

        $this->getJson('/api/student/jobs?search=Solar%20Brand')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.company.name', 'Solar Brand Name');

        $this->getJson('/api/student/jobs?search=SolarTech')
            ->assertOk()
            ->assertJsonCount(1, 'data.items');
    }

    public function test_02_student_can_view_job_details(): void
    {
        Sanctum::actingAs($this->student);

        $response = $this->getJson("/api/student/jobs/{$this->job->id}");
        $response->assertOk()
            ->assertJsonPath('data.title', 'Junior Solar Technician')
            ->assertJsonPath('data.company.name', 'SolarTech Engineering')
            ->assertJsonPath('data.has_applied', false);
    }

    public function test_03_student_can_apply_for_job_with_cover_note(): void
    {
        Sanctum::actingAs($this->student);

        $applyResponse = $this->postJson("/api/student/jobs/{$this->job->id}/apply", [
            'cover_note' => 'I have 6 months experience in solar PV mounting.',
        ]);

        $applyResponse->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('applications', [
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'cover_note' => 'I have 6 months experience in solar PV mounting.',
        ]);

        // Duplicate application should be rejected
        $duplicateResponse = $this->postJson("/api/student/jobs/{$this->job->id}/apply", [
            'cover_note' => 'Duplicate attempt',
        ]);
        $duplicateResponse->assertStatus(422);
    }

    public function test_04_student_can_list_and_view_their_applications(): void
    {
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'cover_note' => 'My application note',
        ]);

        Sanctum::actingAs($this->student);

        // List applications
        $listResponse = $this->getJson('/api/student/applications');
        $listResponse->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.id', $application->id)
            ->assertJsonPath('data.items.0.job.title', 'Junior Solar Technician');

        // View single application detail
        $detailResponse = $this->getJson("/api/student/applications/{$application->id}");
        $detailResponse->assertOk()
            ->assertJsonPath('data.id', $application->id)
            ->assertJsonPath('data.cover_note', 'My application note')
            ->assertJsonPath('data.status', 'pending');
    }

    public function test_student_application_status_counts_are_complete_and_include_hold_in_pending(): void
    {
        $statuses = ['pending', 'hold_kiv', 'shortlisted', 'interviewing', 'hired', 'rejected', 'withdrawn'];

        foreach ($statuses as $index => $status) {
            $job = $this->job;
            if ($index > 0) {
                $job = $this->job->replicate();
                $job->title = "Junior Solar Technician {$index}";
                $job->save();
            }

            Application::create([
                'job_vacancy_id' => $job->id,
                'student_id' => $this->student->id,
                'status' => $status,
            ]);
        }

        Sanctum::actingAs($this->student);

        $this->getJson('/api/student/applications?status=shortlisted')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.status_counts.pending', 2)
            ->assertJsonPath('data.status_counts.shortlisted', 1)
            ->assertJsonPath('data.status_counts.interviewing', 1)
            ->assertJsonPath('data.status_counts.hired', 1)
            ->assertJsonPath('data.status_counts.rejected', 1)
            ->assertJsonPath('data.status_counts.withdrawn', 1);
    }

    public function test_05_company_can_view_candidates_pool_across_all_jobs(): void
    {
        Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'job_match_percent' => 88.5,
            'cover_note' => 'Candidate 1 note',
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->getJson('/api/company/applications');
        $response->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.student.name', 'Alex Wong')
            ->assertJsonPath('data.items.0.job_match_percent', 88.5);

        // Filter by status
        $filterStatus = $this->getJson('/api/company/applications?status=shortlisted');
        $filterStatus->assertOk()
            ->assertJsonCount(0, 'data.items');
    }

    public function test_06_company_can_view_applicants_of_specific_job(): void
    {
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'job_match_percent' => 92.0,
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->getJson("/api/company/jobs/{$this->job->id}/applications");
        $response->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.id', $application->id)
            ->assertJsonPath('data.items.0.student.name', 'Alex Wong');
    }

    public function test_company_worker_list_includes_the_hired_position(): void
    {
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'hired',
        ]);
        Worker::create([
            'company_id' => $this->company->id,
            'student_id' => $this->student->id,
            'application_id' => $application->id,
            'employment_type' => 'full_time',
        ]);

        Sanctum::actingAs($this->company);

        $this->getJson('/api/company/workers')
            ->assertOk()
            ->assertJsonPath('data.items.0.position', 'Junior Solar Technician');
    }

    public function test_07_company_can_view_applicant_details_and_update_status_with_notes(): void
    {
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
            'company_notes' => 'First look candidate.',
        ]);

        Sanctum::actingAs($this->company);

        // Show details
        $detailResponse = $this->getJson("/api/company/applications/{$application->id}");
        $detailResponse->assertOk()
            ->assertJsonPath('data.id', $application->id)
            ->assertJsonPath('data.student.email', 'alex@skillforce.test');

        // Change status to shortlisted and add notes
        $updateResponse = $this->patchJson("/api/company/applications/{$application->id}/status", [
            'status' => 'shortlisted',
            'company_notes' => 'Strong practical skills demonstrated, recommend interview.',
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('data.status', 'shortlisted')
            ->assertJsonPath('data.company_notes', 'Strong practical skills demonstrated, recommend interview.');

        $this->assertDatabaseHas('applications', [
            'id' => $application->id,
            'status' => 'shortlisted',
            'company_notes' => 'Strong practical skills demonstrated, recommend interview.',
        ]);
    }

    public function test_company_is_warned_before_hiring_candidate_with_another_active_full_time_role(): void
    {
        $otherCompany = User::create([
            'name' => 'Other Employer',
            'email' => 'other-employer@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        Worker::create([
            'company_id' => $otherCompany->id,
            'student_id' => $this->student->id,
            'employment_type' => 'full_time',
            'status' => 'active',
        ]);
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'shortlisted',
        ]);

        Sanctum::actingAs($this->company);

        $this->getJson("/api/company/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', true);

        $this->patchJson("/api/company/applications/{$application->id}/status", [
            'status' => 'interviewing',
            'interview_at' => now()->addDay()->toISOString(),
        ])
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', true);

        $this->patchJson("/api/company/applications/{$application->id}/status", ['status' => 'hired'])
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', true)
            ->assertJsonPath('message', 'Note: Candidate currently holds an active full-time role at another company');
    }

    public function test_part_time_employment_at_another_company_does_not_trigger_full_time_warning(): void
    {
        $otherCompany = User::create([
            'name' => 'Other Employer',
            'email' => 'other-employer@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        Worker::create([
            'company_id' => $otherCompany->id,
            'student_id' => $this->student->id,
            'employment_type' => 'part_time',
            'status' => 'active',
        ]);
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'interviewing',
        ]);

        Sanctum::actingAs($this->company);

        $this->getJson("/api/company/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', false);

        $this->patchJson("/api/company/applications/{$application->id}/status", ['status' => 'hired'])
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', false)
            ->assertJsonPath('message', 'Application status updated');
    }

    public function test_full_time_employment_at_the_same_company_does_not_trigger_warning(): void
    {
        Worker::create([
            'company_id' => $this->company->id,
            'student_id' => $this->student->id,
            'employment_type' => 'full_time',
            'status' => 'active',
        ]);
        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'interviewing',
        ]);

        Sanctum::actingAs($this->company);

        $this->getJson("/api/company/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', false);

        $this->patchJson("/api/company/applications/{$application->id}/status", ['status' => 'hired'])
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', false)
            ->assertJsonPath('message', 'Application status updated');
    }

    public function test_hired_full_time_job_is_detected_when_active_worker_type_is_stale(): void
    {
        $otherCompany = User::create([
            'name' => 'Other Employer',
            'email' => 'other-employer@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        Worker::create([
            'company_id' => $otherCompany->id,
            'student_id' => $this->student->id,
            'employment_type' => 'part_time',
            'status' => 'active',
        ]);

        $otherJob = $this->job->replicate();
        $otherJob->company_id = $otherCompany->id;
        $otherJob->title = 'Full-time Role at Other Employer';
        $otherJob->employment_type = 'full_time';
        $otherJob->save();
        Application::create([
            'job_vacancy_id' => $otherJob->id,
            'student_id' => $this->student->id,
            'status' => 'hired',
        ]);

        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'interviewing',
        ]);
        Sanctum::actingAs($this->company);

        $this->getJson("/api/company/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.has_other_active_full_time_employment', true);
    }

    public function test_08_company_cannot_access_other_companies_applications(): void
    {
        $otherCompany = User::create([
            'name' => 'Other Co',
            'email' => 'other@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);

        $application = Application::create([
            'job_vacancy_id' => $this->job->id,
            'student_id' => $this->student->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($otherCompany);

        // Accessing other company application should return 404
        $response = $this->getJson("/api/company/applications/{$application->id}");
        $response->assertNotFound();

        $patchResponse = $this->patchJson("/api/company/applications/{$application->id}/status", [
            'status' => 'shortlisted',
        ]);
        $patchResponse->assertNotFound();
    }

    public function test_09_company_creates_contract_job_with_duration(): void
    {
        Sanctum::actingAs($this->company);

        // Missing duration on contract job should fail validation
        $failResponse = $this->postJson('/api/company/jobs', [
            'title' => 'Contract Electrical Assistant',
            'description' => 'Contract role description',
            'employment_type' => 'contract',
            'closing_date' => now()->addDays(30)->format('Y-m-d'),
            'status' => 'open',
        ]);
        $failResponse->assertStatus(422)
            ->assertJsonValidationErrors(['contract_duration']);

        // With duration should succeed
        $successResponse = $this->postJson('/api/company/jobs', [
            'title' => 'Contract Electrical Assistant',
            'description' => 'Contract role description',
            'employment_type' => 'contract',
            'contract_duration' => 6,
            'closing_date' => now()->addDays(30)->format('Y-m-d'),
            'status' => 'open',
        ]);
        $successResponse->assertCreated()
            ->assertJsonPath('data.contract_duration', 6);
    }
}
