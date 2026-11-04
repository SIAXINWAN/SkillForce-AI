<?php

use App\Http\Controllers\Api\Company\AssessmentModuleController as CompanyAssessmentModuleController;
use App\Http\Controllers\Api\Company\JobVacancyController as CompanyJobVacancyController;
use App\Http\Controllers\Api\Student\JobVacancyController as StudentJobVacancyController;
use Illuminate\Support\Facades\Route;

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('assessment-modules', [CompanyAssessmentModuleController::class, 'index']);
    Route::apiResource('jobs', CompanyJobVacancyController::class);
});

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('jobs', [StudentJobVacancyController::class, 'index']);
    Route::get('jobs/{id}', [StudentJobVacancyController::class, 'show']);
});
