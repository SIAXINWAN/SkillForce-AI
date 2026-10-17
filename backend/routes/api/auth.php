<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
    });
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
