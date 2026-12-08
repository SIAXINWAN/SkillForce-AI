<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\Application;
use App\Models\AssessmentModule;
use App\Models\CompanyProfile;
use App\Models\JobVacancy;
use App\Models\OrderAssignment;
use App\Models\StudentProfile;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MeaningfulDashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $company;
    private User $student;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Superadmin
        $this->admin = User::create([
            'name' => 'Admin Boss',
            'email' => 'admin@skillforce.test',
            'password' => Hash::make('password'),
            'role' => 'superadmin',
            'status' => 'active',
        ]);

        // 2. Company
        $this->company = User::create([
            'name' => 'Apex Robotics',
            'email' => 'apex@skillforce.test',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'Apex Robotics Sdn Bhd',
        ]);

        // 3. Student
        $this->student = User::create([
            'name' => 'Ali Student',
            'email' => 'ali@skillforce.test',
            'password' => Hash::make('password'),
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student->id,
            'institution' => 'Kolej Vokasional',
            'programme' => 'Electronic Technology',
        ]);
    }

    public function test_admin_dashboard_excludes_current_admin_from_total_users(): void
    {
        // Total users in DB: admin (self), company, student
        // Excluded current admin: 2 users (1 company, 1 student)
        $response = $this->actingAs($this->admin, 'sanctum')->getJson('/api/dashboard');

        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertEquals('superadmin', $data['overview']['role']);

        $userCard = collect($data['cards'])->firstWhere('key', 'users');
        $this->assertNotNull($userCard);
        $this->assertEquals(2, $userCard['value']); // Must exclude self!
        $this->assertEquals('/admin/users', $userCard['link']);

        // Check charts exist and ecosystem only has Students and Companies
        $this->assertArrayHasKey('charts', $data);
        $this->assertArrayHasKey('user_growth', $data['charts']);
        $this->assertArrayHasKey('ecosystem', $data['charts']);
        $this->assertCount(2, $data['charts']['ecosystem']);
    }

    public function test_company_dashboard_identifies_new_vs_active_and_has_hiring_funnel(): void
    {
        // First test as fresh company with 0 jobs
        $response = $this->actingAs($this->company, 'sanctum')->getJson('/api/dashboard');
        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertEquals('company', $data['overview']['role']);
        $this->assertTrue($data['overview']['is_new_company']);

        // Now post a job and receive an application
        $job = JobVacancy::create([
            'company_id' => $this->company->id,
            'title' => 'Robotics Technician',
            'description' => 'Assemble bots',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(30),
        ]);

        Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $this->student->id,
            'status' => 'interviewing',
        ]);

        $response2 = $this->actingAs($this->company, 'sanctum')->getJson('/api/dashboard');
        $response2->assertStatus(200);
        $data2 = $response2->json('data');

        $this->assertFalse($data2['overview']['is_new_company']);

        // Cards check
        $openJobsCard = collect($data2['cards'])->firstWhere('key', 'open_jobs');
        $this->assertEquals(1, $openJobsCard['value']);
        $this->assertEquals('/company/jobs', $openJobsCard['link']);

        // Funnel check
        $this->assertArrayHasKey('charts', $data2);
        $this->assertArrayHasKey('hiring_funnel', $data2['charts']);
    }

    public function test_student_dashboard_handles_regular_student_and_promoted_worker(): void
    {
        // Regular student first
        $response = $this->actingAs($this->student, 'sanctum')->getJson('/api/dashboard');
        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertEquals('student', $data['overview']['role']);
        $this->assertFalse($data['overview']['is_worker']);
        $this->assertNull($data['worker_stats']);

        // Now hire this student into a Worker
        $job = JobVacancy::create([
            'company_id' => $this->company->id,
            'title' => 'Wiring Specialist',
            'description' => 'Field work',
            'employment_type' => 'contract',
            'status' => 'open',
            'closing_date' => now()->addDays(30),
        ]);

        $app = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $this->student->id,
            'status' => 'hired',
        ]);

        Worker::create([
            'student_id' => $this->student->id,
            'company_id' => $this->company->id,
            'application_id' => $app->id,
            'employment_type' => 'contract',
            'status' => 'active',
            'start_date' => now(),
        ]);

        $unlinkedCompany = User::create([
            'name' => 'Other Employer',
            'email' => 'other@skillforce.test',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $unlinkedCompany->id,
            'company_name' => 'Other Employer Sdn Bhd',
        ]);
        Worker::create([
            'student_id' => $this->student->id,
            'company_id' => $unlinkedCompany->id,
            'employment_type' => 'part_time',
            'status' => 'active',
        ]);

        // Student is now also a Worker!
        $response2 = $this->actingAs($this->student, 'sanctum')->getJson('/api/dashboard');
        $response2->assertStatus(200);
        $data2 = $response2->json('data');

        $this->assertTrue($data2['overview']['is_worker']);
        $this->assertNotNull($data2['worker_stats']);
        $this->assertCount(1, $data2['worker_stats']['companies']);
        $this->assertEquals('Apex Robotics Sdn Bhd', $data2['worker_stats']['companies'][0]['name']);
        $this->assertEquals('Wiring Specialist', $data2['worker_stats']['companies'][0]['role']);
        $this->assertEquals('contract', $data2['worker_stats']['companies'][0]['employment_type']);

        // Worker duty card added
        $workerCard = collect($data2['cards'])->firstWhere('key', 'worker_tasks');
        $this->assertNotNull($workerCard);
        $this->assertEquals('/student/tasks', $workerCard['link']);
    }
}
