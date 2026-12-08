<?php

use App\Http\Controllers\Api\Student\BadgeController;
use App\Http\Controllers\Api\Student\PortfolioController;
use App\Http\Controllers\Api\Student\ReceiptController;
use App\Http\Controllers\Api\Student\TaskController;
use App\Http\Controllers\Api\Student\TaskProgressLogController;
use Illuminate\Support\Facades\Route;

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('work-companies', [TaskController::class, 'companies']);
    Route::get('tasks', [TaskController::class, 'index']);
    Route::get('tasks/{id}', [TaskController::class, 'show']);
    Route::patch('tasks/{id}/progress', [TaskController::class, 'updateProgress']);
    Route::post('tasks/{id}/submit', [TaskController::class, 'submit']);
    Route::delete('tasks/{id}', [TaskController::class, 'destroy']);
    // temp
    Route::get('portfolio', [PortfolioController::class, 'index']);
    Route::get('portfolio/{id}', [PortfolioController::class, 'show']);

    Route::post('tasks/{id}/progress-log', [TaskProgressLogController::class, 'store']);
    Route::get('tasks/{id}/progress-log', [TaskProgressLogController::class, 'index']);
    Route::get('proof-files/{id}', [TaskProgressLogController::class, 'downloadStudent']);
    Route::post('tasks/{id}/receipts', [ReceiptController::class, 'store']);
    Route::get('tasks/{id}/receipts', [ReceiptController::class, 'index']);
    Route::get('receipts', [ReceiptController::class, 'index']);
    Route::get('receipts/{id}', [ReceiptController::class, 'show']);
    Route::get('receipts/{id}/download', [ReceiptController::class, 'download']);
    Route::get('receipts/{id}/download-proof', [ReceiptController::class, 'downloadStudentProof']);
    Route::delete('receipts/{id}', [ReceiptController::class, 'destroy']);

    Route::prefix('badges')->group(function () {
        Route::get('/', [BadgeController::class, 'index']);
        Route::get('/{id}', [BadgeController::class, 'show']);
        Route::get('/{id}/download', [BadgeController::class, 'download']);
    });
});
