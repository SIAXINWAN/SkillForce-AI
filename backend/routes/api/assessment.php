<?php

use App\Http\Controllers\Api\Admin\AiModelController as AdminAiModelController;
use App\Http\Controllers\Api\Admin\AssessmentModuleController as AdminAssessmentModuleController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AiModelFileController;
use App\Http\Controllers\Api\Student\AssessmentController as StudentAssessmentController;
use Illuminate\Support\Facades\Route;

// Global model files remain public for baseline compatibility. Private model files
// are authorized by AiModelFileController and require a Sanctum token.
Route::get('ai-models/{id}/files/{file}', [AiModelFileController::class, 'show'])
    ->where('file', 'model\.json|metadata\.json|weights\.bin');

Route::prefix('admin')->middleware(['auth:sanctum', 'role:superadmin'])->group(function () {
    Route::apiResource('ai-models', AdminAiModelController::class)->except(['update']);
    // Multipart update must use POST
    Route::post('ai-models/{id}', [AdminAiModelController::class, 'update']);

    Route::post('assessment-modules/review-rubrics', [AdminAssessmentModuleController::class, 'reviewRubrics']);
    Route::apiResource('assessment-modules', AdminAssessmentModuleController::class);
    Route::get('users', [AdminUserController::class, 'index']);
    Route::patch('users/{id}/status', [AdminUserController::class, 'updateStatus']);
});

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('applications/{id}/assessment', [StudentAssessmentController::class, 'show']);
    Route::post('applications/{id}/assessment-results', [StudentAssessmentController::class, 'storeResult']);
    Route::post('applications/{id}/assessments/submit', [StudentAssessmentController::class, 'submitAll']);
});
