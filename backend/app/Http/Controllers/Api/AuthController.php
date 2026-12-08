<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\VerifyRegistrationOtpRequest;
use App\Mail\RegistrationOtpMail;
use App\Models\CompanyProfile;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class AuthController extends Controller
{
    /**
     * Send a 6-digit registration OTP to the applicant's email address.
     */
    public function sendRegistrationOtp(RegisterRequest $request): JsonResponse
    {
        $email = strtolower(trim($request->input('email')));
        $throttleKey = 'registration_otp_throttle:' . md5($email);

        if (Cache::has($throttleKey)) {
            return $this->error('A verification code was recently sent. Please wait 60 seconds before requesting another.', 429);
        }

        $otp = sprintf('%06d', random_int(100000, 999999));
        $cacheKey = 'registration_otp:' . md5($email);

        Cache::put($cacheKey, Hash::make($otp), now()->addMinutes(10));
        Cache::put($throttleKey, true, now()->addSeconds(60));

        Mail::to($email)->send(new RegistrationOtpMail($otp, $request->input('name')));

        return $this->success(null, 'Verification code sent to your email.');
    }

    /**
     * Verify the 6-digit OTP and complete registration.
     */
    public function verifyRegistrationOtp(VerifyRegistrationOtpRequest $request): JsonResponse
    {
        $email = strtolower(trim($request->input('email')));
        $cacheKey = 'registration_otp:' . md5($email);
        $cachedHash = Cache::get($cacheKey);

        if (! $cachedHash) {
            return $this->error('The verification code has expired or is invalid. Please request a new one.', 422);
        }

        if (! Hash::check($request->input('otp'), $cachedHash)) {
            return $this->error('Invalid verification code. Please check your email and try again.', 422);
        }

        Cache::forget($cacheKey);
        Cache::forget('registration_otp_throttle:' . md5($email));

        $data = $request->validated();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
                'email_verified_at' => now(),
                'terms_accepted_at' => now(),
                'terms_version' => $data['terms_version'],
            ]);

            if ($data['role'] === 'company') {
                CompanyProfile::create([
                    'user_id' => $user->id,
                    'company_name' => $data['company_name'],
                ]);
            } else {
                StudentProfile::create(['user_id' => $user->id]);
            }

            return $user;
        });

        return $this->success([
            'user' => $this->withProfile($user),
            'token' => $user->createToken('api')->plainTextToken,
        ], 'Registered and verified successfully', 201);
    }

    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
                'email_verified_at' => now(),
                'terms_accepted_at' => now(),
                'terms_version' => $data['terms_version'],
            ]);

            if ($data['role'] === 'company') {
                CompanyProfile::create([
                    'user_id' => $user->id,
                    'company_name' => $data['company_name'],
                ]);
            } else {
                StudentProfile::create(['user_id' => $user->id]);
            }

            return $user;
        });

        return $this->success([
            'user' => $this->withProfile($user),
            'token' => $user->createToken('api')->plainTextToken,
        ], 'Registered successfully', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return $this->error('Invalid email or password.', 401);
        }

        if ($user->status !== 'active') {
            return $this->error('Account is suspended.', 403);
        }

        return $this->success([
            'user' => $this->withProfile($user),
            'token' => $user->createToken('api')->plainTextToken,
        ], 'Login successful');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return $this->success(null, 'Logged out');
    }

    public function me(Request $request): JsonResponse
    {
        return $this->success($this->withProfile($request->user()));
    }

    private function withProfile(User $user): User
    {
        return match ($user->role) {
            'company' => $user->load('companyProfile'),
            'student' => $user->load('studentProfile'),
            default => $user,
        };
    }
}
