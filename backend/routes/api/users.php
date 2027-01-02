<?php

use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Admin\MaintenanceModeController;
use App\Http\Controllers\Api\Admin\DatabaseExportController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin')->middleware(['auth:sanctum', 'role:superadmin'])->group(function () {
    Route::get('maintenance-mode', [MaintenanceModeController::class, 'show']);
    Route::put('maintenance-mode', [MaintenanceModeController::class, 'update']);
    Route::get('export/database', [DatabaseExportController::class, 'export']);
    Route::get('users', [UserController::class, 'index']);
    Route::get('users/{id}', [UserController::class, 'show']);
    Route::patch('users/{id}/status', [UserController::class, 'updateStatus']);
});
