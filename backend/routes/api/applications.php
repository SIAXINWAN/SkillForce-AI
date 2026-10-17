<?php

use App\Http\Controllers\Api\Company\ApplicationController as CompanyApplicationController;
use App\Http\Controllers\Api\Student\ApplicationController as StudentApplicationController;
use Illuminate\Support\Facades\Route;

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::post('jobs/{id}/apply', [StudentApplicationController::class, 'store']);
    Route::get('applications', [StudentApplicationController::class, 'index']);
    Route::get('applications/{id}', [StudentApplicationController::class, 'show']);
});

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('jobs/{id}/applications', [CompanyApplicationController::class, 'index']);
    Route::get('applications/{id}', [CompanyApplicationController::class, 'show']);
    Route::patch('applications/{id}/status', [CompanyApplicationController::class, 'updateStatus']);
});
