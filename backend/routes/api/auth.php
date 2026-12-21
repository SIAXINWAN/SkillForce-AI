<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\Company\BadgeController as CompanyBadgeController;
use App\Http\Controllers\Api\Company\ProfileController as CompanyProfileController;
use App\Http\Controllers\Api\Student\BadgeController as StudentBadgeController;
use App\Http\Controllers\Api\Student\ProfileController as StudentProfileController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register/send-otp', [AuthController::class, 'sendRegistrationOtp'])->middleware('throttle:registration-otp-send');
    Route::post('register/verify-otp', [AuthController::class, 'verifyRegistrationOtp'])->middleware('throttle:registration-otp-verify');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('forgot-password', [PasswordResetController::class, 'forgotPassword'])->middleware('throttle:password-reset-request');
    Route::post('reset-password', [PasswordResetController::class, 'resetPassword'])->middleware('throttle:password-reset-complete');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
    });
});

Route::middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('student/profile', [StudentProfileController::class, 'show']);
    Route::put('student/profile', [StudentProfileController::class, 'update']);
});

Route::middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('company/profile', [CompanyProfileController::class, 'show']);
    Route::put('company/profile', [CompanyProfileController::class, 'update']);
});

// RBAC Test Route (later can remove)
$rolePing = fn(string $role) => fn() => response()->json([
    'success' => true,
    'message' => "$role ok",
    'data' => null,
]);

Route::middleware(['auth:sanctum', 'role:superadmin'])->get('admin/ping', $rolePing('superadmin'));
Route::middleware(['auth:sanctum', 'role:company'])->get('company/ping', $rolePing('company'));
Route::middleware(['auth:sanctum', 'role:student'])->get('student/ping', $rolePing('student'));

Route::get('badges/{hash}/verify', [StudentBadgeController::class, 'verify']);
