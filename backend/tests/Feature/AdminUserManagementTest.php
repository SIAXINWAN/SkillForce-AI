<?php

namespace Tests\Feature;

use App\Models\CompanyProfile;
use App\Models\JobVacancy;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $company;
    private User $student1;
    private User $student2;
    private JobVacancy $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@skillforce.test',
            'password' => 'password',
            'role' => 'superadmin',
            'status' => 'active',
        ]);

        $this->company = User::create([
            'name' => 'Demo Company',
            'email' => 'company@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'Demo Electrical Sdn Bhd',
            'industry' => 'Electrical Services',
            'address' => 'Demo Street 1',
            'phone' => '0123456789',
            'description' => 'Demo company.',
        ]);

        $this->student1 = User::create([
            'name' => 'Demo Student 1',
            'email' => 'student@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student1->id,
            'phone' => '0129999999',
            'institution' => 'Demo TVET College',
            'programme' => 'Electrical Wiring',
            'skills' => ['wiring', 'safety'],
        ]);

        $this->student2 = User::create([
            'name' => 'Demo Student 2',
            'email' => 'student2@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student2->id,
            'phone' => '0128888888',
            'institution' => 'Demo TVET College',
            'programme' => 'Electrical Wiring',
            'skills' => ['wiring'],
        ]);

        $this->job = JobVacancy::create([
            'company_id' => $this->company->id,
            'title' => 'Electrical Technician',
            'description' => 'Wiring work',
            'requirements' => 'Cert in electrical',
            'employment_type' => 'full_time',
            'location' => 'Kuala Lumpur',
            'status' => 'open',
            'closing_date' => now()->addDays(30),
        ]);
    }

    public function test_01_admin_can_list_manageable_users_only(): void
    {
        $response = $this->actingAs($this->admin)->getJson('/api/admin/users');

        $response->assertOk();
        $response->assertJsonStructure([
            'success',
            'data' => [
                'items' => [
                    '*' => [
                        'id', 'name', 'email', 'role', 'status',
                        'institution', 'programme', 'company_name', 'industry',
                        'created_at',
                    ],
                ],
                'pagination' => ['current_page', 'last_page', 'per_page', 'total'],
            ],
        ]);

        $items = $response->json('data.items');
        $this->assertCount(3, $items);

        $roles = array_column($items, 'role');
        $this->assertNotContains('superadmin', $roles);
        $this->assertContains('company', $roles);
        $this->assertContains('student', $roles);

        foreach ($items as $item) {
            if ($item['role'] === 'student') {
                $this->assertArrayHasKey('applications_count', $item);
            }
            if ($item['role'] === 'company') {
                $this->assertArrayHasKey('jobs_count', $item);
            }
        }
    }

    public function test_02_filtering_by_role_status_search(): void
    {
        // ?role=company
        $resRole = $this->actingAs($this->admin)->getJson('/api/admin/users?role=company');
        $resRole->assertOk();
        $this->assertCount(1, $resRole->json('data.items'));
        $this->assertSame('company', $resRole->json('data.items.0.role'));

        // ?status=active
        $resStatus = $this->actingAs($this->admin)->getJson('/api/admin/users?status=active');
        $resStatus->assertOk();
        $this->assertCount(3, $resStatus->json('data.items'));

        // ?search=Demo
        $resDemo = $this->actingAs($this->admin)->getJson('/api/admin/users?search=Demo');
        $resDemo->assertOk();
        $this->assertCount(3, $resDemo->json('data.items'));

        // ?search=Electrical (matches company_name)
        $resElec = $this->actingAs($this->admin)->getJson('/api/admin/users?search=Electrical');
        $resElec->assertOk();
        $this->assertCount(1, $resElec->json('data.items'));
        $this->assertSame('Demo Electrical Sdn Bhd', $resElec->json('data.items.0.company_name'));

        // ?search=student2@ (matches email)
        $resStud2 = $this->actingAs($this->admin)->getJson('/api/admin/users?search=student2@');
        $resStud2->assertOk();
        $this->assertCount(1, $resStud2->json('data.items'));
        $this->assertSame('student2@skillforce.test', $resStud2->json('data.items.0.email'));
    }

    public function test_03_detail_endpoint_with_role_specific_profile(): void
    {
        // Company
        $resComp = $this->actingAs($this->admin)->getJson("/api/admin/users/{$this->company->id}");
        $resComp->assertOk();
        $resComp->assertJsonPath('data.profile.company_name', 'Demo Electrical Sdn Bhd');
        $resComp->assertJsonPath('data.profile.industry', 'Electrical Services');

        // Student
        $resStud = $this->actingAs($this->admin)->getJson("/api/admin/users/{$this->student1->id}");
        $resStud->assertOk();
        $resStud->assertJsonPath('data.profile.institution', 'Demo TVET College');
        $resStud->assertJsonPath('data.profile.programme', 'Electrical Wiring');
    }

    public function test_04_admin_user_cannot_be_viewed_returns_404(): void
    {
        $res = $this->actingAs($this->admin)->getJson("/api/admin/users/{$this->admin->id}");
        $res->assertNotFound();
    }

    public function test_05_admin_can_suspend_user_and_revokes_tokens(): void
    {
        $token = $this->student2->createToken('auth')->plainTextToken;

        $resPatch = $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student2->id}/status", [
            'status' => 'suspended',
        ]);
        $resPatch->assertOk();
        $resPatch->assertJsonPath('data.status', 'suspended');

        // Check tokens deleted from database
        $this->assertSame(0, $this->student2->tokens()->count());

        // Login attempt fails with 403
        $this->withHeader('Origin', 'http://localhost:5173');
        $resLogin = $this->postJson('/api/auth/login', [
            'email' => 'student2@skillforce.test',
            'password' => 'password',
        ]);
        $resLogin->assertStatus(403);
        $resLogin->assertJsonPath('message', 'Account is suspended.');
    }

    public function test_06_patch_status_validation_and_idempotency(): void
    {
        // Idempotent: patch same status returns 200
        $resIdem = $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student1->id}/status", [
            'status' => 'active',
        ]);
        $resIdem->assertOk();

        // Invalid status returns 422
        $resInvalid = $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student1->id}/status", [
            'status' => 'abc',
        ]);
        $resInvalid->assertStatus(422);

        // Missing status returns 422
        $resMissing = $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student1->id}/status", []);
        $resMissing->assertStatus(422);
    }

    public function test_07_activating_suspended_user_allows_login(): void
    {
        $this->student2->update(['status' => 'suspended']);

        $resPatch = $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student2->id}/status", [
            'status' => 'active',
        ]);
        $resPatch->assertOk();
        $resPatch->assertJsonPath('data.status', 'active');

        $this->withHeader('Origin', 'http://localhost:5173');
        $resLogin = $this->postJson('/api/auth/login', [
            'email' => 'student2@skillforce.test',
            'password' => 'password',
        ]);
        $resLogin->assertOk();
    }

    public function test_08_suspending_company_hides_jobs_and_rejects_applications(): void
    {
        $compToken = $this->company->createToken('auth')->plainTextToken;

        // Suspend company
        $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->company->id}/status", [
            'status' => 'suspended',
        ])->assertOk();

        // Company tokens deleted
        $this->assertSame(0, $this->company->tokens()->count());

        // Student lists jobs: suspended company jobs disappear
        $resJobs = $this->actingAs($this->student1)->getJson('/api/student/jobs');
        $resJobs->assertOk();
        $this->assertCount(0, $resJobs->json('data.items'));

        // Student tries to view job: 404
        $this->actingAs($this->student1)->getJson("/api/student/jobs/{$this->job->id}")
            ->assertNotFound();

        // Student tries to apply to job: 404
        $this->actingAs($this->student1)->postJson("/api/student/jobs/{$this->job->id}/apply", [])
            ->assertNotFound();

        // Reactivate company: job reappears
        $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->company->id}/status", [
            'status' => 'active',
        ])->assertOk();

        $resJobsReactivated = $this->actingAs($this->student1)->getJson('/api/student/jobs');
        $resJobsReactivated->assertOk();
        $this->assertCount(1, $resJobsReactivated->json('data.items'));
    }

    public function test_09_authorization_rules(): void
    {
        // Student cannot access admin users endpoint -> 403
        $this->actingAs($this->student1)->getJson('/api/admin/users')
            ->assertForbidden();

        // Company cannot access admin users endpoint -> 403
        $this->actingAs($this->company)->getJson('/api/admin/users')
            ->assertForbidden();
    }

    public function test_10_unauthenticated_access_returns_401(): void
    {
        // Unauthenticated access -> 401
        $this->getJson('/api/admin/users')
            ->assertUnauthorized();
    }
}
