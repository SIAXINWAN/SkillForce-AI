<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ResetPasswordMail;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class PasswordResetController extends Controller
{
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if ($user) {
            $token = Str::random(64);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($token),
                    'created_at' => now(),
                ]
            );

            $frontendUrl = rtrim(env('FRONTEND_URL') ?: config('app.frontend_url') ?: 'http://localhost:5173', '/');
            $resetUrl = "{$frontendUrl}/reset-password?token={$token}&email=" . urlencode($user->email);

            Mail::to($user->email)->send(new ResetPasswordMail($user, $resetUrl));
        }

        return $this->success(
            null,
            'If your email is registered in our system, you will receive a password reset link shortly.'
        );
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => [
                'required',
                'string',
                Password::min(8)
                    ->letters()
                    ->mixedCase()
                    ->numbers()
                    ->symbols(),
                'confirmed',
            ],
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('email', $validated['email'])
            ->first();

        if (! $record) {
            return $this->error('This password reset link is invalid or has expired. Please request a new one.', 422);
        }

        if (Carbon::parse($record->created_at)->addMinutes(60)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();
            return $this->error('This password reset link has expired. Please request a new one.', 422);
        }

        if (! Hash::check($validated['token'], $record->token)) {
            return $this->error('This password reset link is invalid or has expired. Please request a new one.', 422);
        }

        $user = User::where('email', $validated['email'])->first();

        if (! $user) {
            return $this->error('User account not found.', 404);
        }

        $user->password = Hash::make($validated['password']);
        $user->save();

        // Invalidate active login tokens for security
        $user->tokens()->delete();
        if (\Illuminate\Support\Facades\Schema::hasTable('sessions')) {
            DB::table('sessions')->where('user_id', $user->id)->delete();
        }

        // Clear used token
        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        return $this->success(null, 'Your password has been reset successfully. You can now log in.');
    }
}
