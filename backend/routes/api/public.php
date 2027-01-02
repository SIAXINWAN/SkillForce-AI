<?php

use App\Http\Controllers\Api\Public\PortfolioController;
use Illuminate\Support\Facades\Route;

Route::prefix('public')->group(function () {
    Route::get('portfolio/{student_id}', [PortfolioController::class, 'index']);
    Route::get('portfolio/{student_id}/{badge_id}', [PortfolioController::class, 'show']);
    Route::get('portfolio/{student_id}/{badge_id}/download', [PortfolioController::class, 'download']);
});
