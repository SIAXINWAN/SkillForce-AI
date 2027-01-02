<?php

use App\Http\Controllers\Api\Company\AssignmentController;
use App\Http\Controllers\Api\Company\BadgeController;
use App\Http\Controllers\Api\Company\ClientOrderController;
use App\Http\Controllers\Api\Company\ReceiptController;
use App\Http\Controllers\Api\Company\ReceiptPaymentController;
use App\Http\Controllers\Api\Company\ReviewController;
use App\Http\Controllers\Api\Company\WorkerController;
use App\Http\Controllers\Api\Company\DataExportController;
use App\Http\Controllers\Api\Student\TaskProgressLogController;
use Illuminate\Support\Facades\Route;

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('export/data', [DataExportController::class, 'export']);
    Route::get('workers', [WorkerController::class, 'index']);
    Route::get('workers/{id}', [WorkerController::class, 'show']);
    Route::patch('workers/{id}', [WorkerController::class, 'update']);

    Route::get('orders/{id}/edit', [ClientOrderController::class, 'edit']);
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

    Route::prefix('receipts')->group(function () {
        Route::get('/', [ReceiptController::class, 'index']);
        Route::get('/payment-history', [ReceiptPaymentController::class, 'history']);
        Route::get('/{id}', [ReceiptController::class, 'show']);
        Route::get('/{id}/download', [ReceiptController::class, 'download']);
        Route::patch('/{id}/approve', [ReceiptController::class, 'approve']);
        Route::patch('/{id}/reject', [ReceiptController::class, 'reject']);
    });
    Route::post('receipts/pay', [ReceiptPaymentController::class, 'pay']);
    Route::get('receipts/{id}/download-proof', [ReceiptPaymentController::class, 'downloadProof']);
    Route::get('receipts/payment-history', [ReceiptPaymentController::class, 'history']);

    Route::prefix('badges')->group(function () {
        Route::get('/', [BadgeController::class, 'index']);
        Route::post('/', [BadgeController::class, 'store']);
        Route::get('/{id}', [BadgeController::class, 'show']);
        Route::patch('/{id}/revoke', [BadgeController::class, 'revoke']);
        Route::delete('/{id}', [BadgeController::class, 'destroy']);
        Route::get('/{id}/download', [BadgeController::class, 'download']);
    });
});
