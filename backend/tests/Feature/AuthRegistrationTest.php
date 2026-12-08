<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_requires_password_confirmation(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'John Doe',
            'email' => 'john@test.com',
            'password' => 'Secret123!',
            'password_confirmation' => 'mismatch456!',
            'role' => 'student',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    public function test_registration_succeeds_with_valid_confirmation(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'John Doe',
            'email' => 'john@test.com',
            'password' => 'Secret123!',
            'password_confirmation' => 'Secret123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.user.email', 'john@test.com')
            ->assertJsonPath('data.user.is_worker', false);
    }

    public function test_user_is_worker_attribute_detects_active_worker(): void
    {
        $company = User::create([
            'name' => 'Company User',
            'email' => 'comp@test.com',
            'password' => 'secret123',
            'role' => 'company',
            'status' => 'active',
        ]);

        $student = User::create([
            'name' => 'Ali Student',
            'email' => 'ali@test.com',
            'password' => 'secret123',
            'role' => 'student',
            'status' => 'active',
        ]);

        $this->assertFalse($student->is_worker);

        Worker::create([
            'company_id' => $company->id,
            'student_id' => $student->id,
            'status' => 'active',
            'employment_type' => 'permanent',
        ]);

        $student->refresh();
        $this->assertTrue($student->is_worker);
    }
}
