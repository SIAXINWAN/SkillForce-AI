<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_login_attempts_are_rate_limited_per_email_and_ip(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/login', [
                'email' => 'unknown@example.test',
                'password' => 'WrongPassword1!',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/auth/login', [
            'email' => 'unknown@example.test',
            'password' => 'WrongPassword1!',
        ])->assertStatus(429);
    }

    public function test_registration_otp_verification_attempts_are_limited(): void
    {
        $payload = [
            'otp' => '000000',
            'name' => 'OTP Test',
            'email' => 'otp-limit@example.test',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ];

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/register/verify-otp', $payload)->assertUnprocessable();
        }

        $this->postJson('/api/auth/register/verify-otp', $payload)->assertStatus(429);
        $this->assertDatabaseMissing('users', ['email' => 'otp-limit@example.test']);
    }
}
