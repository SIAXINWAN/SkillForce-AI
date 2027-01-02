<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_request_password_reset_link(): void
    {
        Mail::fake();

        $user = User::create([
            'name' => 'Test User',
            'email' => 'testuser@skillforce.test',
            'password' => Hash::make('oldpassword123'),
            'role' => 'student',
            'status' => 'active',
        ]);

        $response = $this->postJson('/api/auth/forgot-password', [
            'email' => 'testuser@skillforce.test',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('password_reset_tokens', [
            'email' => 'testuser@skillforce.test',
        ]);

        Mail::assertSent(ResetPasswordMail::class, function ($mail) use ($user) {
            return $mail->hasTo($user->email) && str_contains($mail->resetUrl, 'token=');
        });
    }

    public function test_forgot_password_returns_success_for_nonexistent_email_without_sending(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/auth/forgot-password', [
            'email' => 'nonexistent@skillforce.test',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        Mail::assertNothingSent();
    }

    public function test_user_can_reset_password_with_valid_token(): void
    {
        $user = User::create([
            'name' => 'Alice Test',
            'email' => 'alice@skillforce.test',
            'password' => Hash::make('oldpassword123'),
            'role' => 'student',
            'status' => 'active',
        ]);

        $plainToken = 'valid-test-token-string-1234567890';
        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make($plainToken),
            'created_at' => now(),
        ]);

        $response = $this->postJson('/api/auth/reset-password', [
            'email' => $user->email,
            'token' => $plainToken,
            'password' => 'NewSecretPass123!',
            'password_confirmation' => 'NewSecretPass123!',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        // Token should be consumed and deleted
        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => $user->email,
        ]);

        // Old password no longer works
        $user->refresh();
        $this->assertTrue(Hash::check('NewSecretPass123!', $user->password));
        $this->assertFalse(Hash::check('oldpassword123', $user->password));

        // Can log in with new password
        $this->withHeader('Origin', 'http://localhost:5173');
        $loginRes = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'NewSecretPass123!',
        ]);
        $loginRes->assertStatus(200);
    }

    public function test_reset_password_fails_with_expired_token(): void
    {
        $user = User::create([
            'name' => 'Expired User',
            'email' => 'expired@skillforce.test',
            'password' => Hash::make('oldpassword123'),
            'role' => 'student',
            'status' => 'active',
        ]);

        $plainToken = 'expired-token-123456';
        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make($plainToken),
            'created_at' => Carbon::now()->subMinutes(65),
        ]);

        $response = $this->postJson('/api/auth/reset-password', [
            'email' => $user->email,
            'token' => $plainToken,
            'password' => 'NewSecretPass123!',
            'password_confirmation' => 'NewSecretPass123!',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_reset_password_fails_with_invalid_token(): void
    {
        $user = User::create([
            'name' => 'Invalid Token User',
            'email' => 'invalid@skillforce.test',
            'password' => Hash::make('oldpassword123'),
            'role' => 'student',
            'status' => 'active',
        ]);

        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make('real-token'),
            'created_at' => now(),
        ]);

        $response = $this->postJson('/api/auth/reset-password', [
            'email' => $user->email,
            'token' => 'wrong-token',
            'password' => 'NewSecretPass123!',
            'password_confirmation' => 'NewSecretPass123!',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_reset_password_validates_password_confirmation(): void
    {
        $response = $this->postJson('/api/auth/reset-password', [
            'email' => 'anyone@skillforce.test',
            'token' => 'some-token',
            'password' => 'NewSecretPass123!',
            'password_confirmation' => 'mismatched123!',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }
}
