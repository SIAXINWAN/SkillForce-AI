<?php

use App\Http\Controllers\Api\Student\PortfolioController;
use App\Http\Controllers\Api\Student\TaskController;
use Illuminate\Support\Facades\Route;

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('tasks', [TaskController::class, 'index']);
    Route::get('tasks/{id}', [TaskController::class, 'show']);
    Route::patch('tasks/{id}/progress', [TaskController::class, 'updateProgress']);
    Route::post('tasks/{id}/submit', [TaskController::class, 'submit']);
    Route::delete('tasks/{id}', [TaskController::class, 'destroy']);
    Route::get('portfolio', [PortfolioController::class, 'index']);
    Route::get('portfolio/{id}', [PortfolioController::class, 'show']);
});
