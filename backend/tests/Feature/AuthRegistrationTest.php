<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_direct_registration_route_is_not_exposed(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'John Doe',
            'email' => 'john@test.com',
            'password' => 'Secret123!',
            'password_confirmation' => 'mismatch456!',
            'role' => 'student',
        ]);

        $response->assertNotFound();
        $this->assertDatabaseMissing('users', ['email' => 'john@test.com']);
    }

    public function test_valid_payload_cannot_bypass_otp_registration(): void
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

        $response->assertNotFound();
        $this->assertDatabaseMissing('users', ['email' => 'john@test.com']);
    }

    public function test_login_uses_a_server_session_without_returning_a_bearer_token(): void
    {
        User::create([
            'name' => 'Cookie User',
            'email' => 'cookie@test.com',
            'password' => 'StrongPass123!',
            'role' => 'student',
            'status' => 'active',
        ]);

        $this->withHeader('Origin', 'http://localhost:5173');
        $login = $this->postJson('/api/auth/login', [
            'email' => 'cookie@test.com',
            'password' => 'StrongPass123!',
        ]);

        $login->assertOk()
            ->assertJsonPath('data.user.email', 'cookie@test.com')
            ->assertJsonMissingPath('data.token');

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'cookie@test.com');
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
