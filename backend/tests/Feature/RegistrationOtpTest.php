<?php

namespace Tests\Feature;

use App\Mail\RegistrationOtpMail;
use App\Models\CompanyProfile;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class RegistrationOtpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Cache::flush();
    }

    public function test_send_otp_validates_strict_password_rules(): void
    {
        // 1. Missing uppercase
        $res = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Alice Test',
            'email' => 'alice@test.com',
            'password' => 'secret123!',
            'password_confirmation' => 'secret123!',
            'role' => 'student',
        ]);
        $res->assertStatus(422)->assertJsonValidationErrors(['password']);

        // 2. Missing number
        $res = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Alice Test',
            'email' => 'alice@test.com',
            'password' => 'SecretPass!',
            'password_confirmation' => 'SecretPass!',
            'role' => 'student',
        ]);
        $res->assertStatus(422)->assertJsonValidationErrors(['password']);

        // 3. Missing symbol
        $res = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Alice Test',
            'email' => 'alice@test.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'role' => 'student',
        ]);
        $res->assertStatus(422)->assertJsonValidationErrors(['password']);

        // 4. Too short (< 8 chars)
        $res = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Alice Test',
            'email' => 'alice@test.com',
            'password' => 'Aa1!',
            'password_confirmation' => 'Aa1!',
            'role' => 'student',
        ]);
        $res->assertStatus(422)->assertJsonValidationErrors(['password']);

        // 5. Company role requires company_name
        $res = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Acme Admin',
            'email' => 'acme@test.com',
            'password' => 'SecurePass123!',
            'password_confirmation' => 'SecurePass123!',
            'role' => 'company',
        ]);
        $res->assertStatus(422)->assertJsonValidationErrors(['company_name']);
    }

    public function test_send_otp_dispatches_email_and_stores_hash(): void
    {
        $response = $this->postJson('/api/auth/register/send-otp', [
            'name' => 'Valid Student',
            'email' => 'student@test.com',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        Mail::assertSent(RegistrationOtpMail::class, function ($mail) {
            return $mail->hasTo('student@test.com') && strlen($mail->otp) === 6;
        });

        $this->assertTrue(Cache::has('registration_otp:' . md5('student@test.com')));
    }

    public function test_send_otp_rate_limiting_protects_against_spam(): void
    {
        $payload = [
            'name' => 'Rapid Requester',
            'email' => 'rapid@test.com',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ];

        // First call: 200
        $this->postJson('/api/auth/register/send-otp', $payload)->assertStatus(200);

        // Immediate second call: 429
        $response = $this->postJson('/api/auth/register/send-otp', $payload);
        $response->assertStatus(429)
            ->assertJsonPath('success', false);
    }

    public function test_verify_otp_rejects_expired_or_incorrect_code(): void
    {
        $payload = [
            'otp' => '123456',
            'name' => 'Bob Test',
            'email' => 'bob@test.com',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ];

        // 1. Without sending OTP first (expired or non-existent)
        $this->postJson('/api/auth/register/verify-otp', $payload)
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        // 2. Cache correct OTP, but submit wrong OTP
        Cache::put('registration_otp:' . md5('bob@test.com'), Hash::make('654321'), now()->addMinutes(10));

        $this->postJson('/api/auth/register/verify-otp', $payload)
            ->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_verify_otp_creates_verified_student_user(): void
    {
        $email = 'verified.student@test.com';
        $otp = '849201';
        Cache::put('registration_otp:' . md5($email), Hash::make($otp), now()->addMinutes(10));

        $this->withHeader('Origin', 'http://localhost:5173');
        $response = $this->postJson('/api/auth/register/verify-otp', [
            'otp' => $otp,
            'name' => 'Verified Student',
            'email' => $email,
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'role' => 'student',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', $email)
            ->assertJsonPath('data.user.role', 'student');

        $this->assertNull($response->json('data.token'));

        $user = User::where('email', $email)->first();
        $this->assertNotNull($user);
        $this->assertNotNull($user->email_verified_at);
        $this->assertTrue(StudentProfile::where('user_id', $user->id)->exists());

        // OTP cache should be consumed and cleared
        $this->assertFalse(Cache::has('registration_otp:' . md5($email)));
    }

    public function test_verify_otp_creates_verified_company_user(): void
    {
        $email = 'hr@techcorp.com';
        $otp = '319482';
        Cache::put('registration_otp:' . md5($email), Hash::make($otp), now()->addMinutes(10));

        $this->withHeader('Origin', 'http://localhost:5173');
        $response = $this->postJson('/api/auth/register/verify-otp', [
            'otp' => $otp,
            'name' => 'HR Manager',
            'email' => $email,
            'company_name' => 'TechCorp Global',
            'password' => 'EnterprisePass999!',
            'password_confirmation' => 'EnterprisePass999!',
            'role' => 'company',
            'terms_accepted' => true,
            'terms_version' => 'talentry-terms-v1.0-2026-12-08',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', $email)
            ->assertJsonPath('data.user.role', 'company');

        $user = User::where('email', $email)->first();
        $this->assertNotNull($user);
        $this->assertNotNull($user->email_verified_at);

        $profile = CompanyProfile::where('user_id', $user->id)->first();
        $this->assertNotNull($profile);
        $this->assertSame('TechCorp Global', $profile->company_name);
    }
}
