<?php

use App\Http\Controllers\Api\Company\AssignmentController;
use App\Http\Controllers\Api\Company\ClientOrderController;
use App\Http\Controllers\Api\Company\ReviewController;
use App\Http\Controllers\Api\Company\WorkerController;
use App\Http\Controllers\Api\Student\TaskProgressLogController;
use Illuminate\Support\Facades\Route;

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('workers', [WorkerController::class, 'index']);
    Route::get('workers/{id}', [WorkerController::class, 'show']);
    Route::patch('workers/{id}', [WorkerController::class, 'update']);

    Route::apiResource('orders', ClientOrderController::class);
    Route::post('orders/{id}/cancel', [ClientOrderController::class, 'cancel']);
    Route::post('orders/{id}/assignments', [AssignmentController::class, 'store']);

    Route::get('assignments', [AssignmentController::class, 'index']);
    Route::get('assignments/{id}', [AssignmentController::class, 'show']);
    Route::put('assignments/{id}', [AssignmentController::class, 'update']);
    Route::delete('assignments/{id}', [AssignmentController::class, 'destroy']);
    Route::post('assignments/{id}/cancel', [AssignmentController::class, 'cancel']);

    Route::get('reviews', [ReviewController::class, 'index']);
    Route::post('assignments/{id}/review', [ReviewController::class, 'storeReview']);

    Route::get('assignments/{id}/progress-log', [TaskProgressLogController::class, 'companyIndex']);
    Route::get('proof-files/{id}', [TaskProgressLogController::class, 'downloadCompany']);
});
