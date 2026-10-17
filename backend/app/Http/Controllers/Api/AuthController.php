<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\CompanyProfile;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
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
