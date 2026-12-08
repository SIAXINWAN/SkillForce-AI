<?php

use App\Http\Controllers\Api\Company\ApplicationController as CompanyApplicationController;
use App\Http\Controllers\Api\Company\NotificationController as CompanyNotificationController;
use App\Http\Controllers\Api\Student\ApplicationController as StudentApplicationController;
use App\Http\Controllers\Api\Student\NotificationController;
use Illuminate\Support\Facades\Route;

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::post('jobs/{id}/apply', [StudentApplicationController::class, 'store']);
    Route::get('applications', [StudentApplicationController::class, 'index']);
    Route::get('applications/{id}', [StudentApplicationController::class, 'show']);
    Route::post('applications/{id}/skillcam-consent', [StudentApplicationController::class, 'recordSkillCamConsent']);
    Route::patch('applications/{id}/withdraw', [StudentApplicationController::class, 'withdraw']);
    Route::post('applications/{id}/resume', [StudentApplicationController::class, 'uploadResume']);
    Route::get('applications/{id}/resume', [StudentApplicationController::class, 'resume']);

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('notifications/{id}/read', [NotificationController::class, 'markRead']);
});

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    Route::get('applications', [CompanyApplicationController::class, 'candidates']);
    Route::get('jobs/{id}/applications', [CompanyApplicationController::class, 'index']);
    Route::get('applications/{id}', [CompanyApplicationController::class, 'show']);
    Route::get('applications/{id}/resume', [CompanyApplicationController::class, 'resume']);
    Route::patch('applications/{id}/status', [CompanyApplicationController::class, 'updateStatus']);
    Route::patch('applications/{id}/assessment-results/{resultId}/review', [CompanyApplicationController::class, 'reviewAssessment']);

    Route::get('notifications', [CompanyNotificationController::class, 'index']);
    Route::get('notifications/unread-count', [CompanyNotificationController::class, 'unreadCount']);
    Route::post('notifications/read-all', [CompanyNotificationController::class, 'markAllRead']);
    Route::post('notifications/{id}/read', [CompanyNotificationController::class, 'markRead']);
});
