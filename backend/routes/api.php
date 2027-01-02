<?php

use Illuminate\Support\Facades\Route;

Route::get('/maintenance-status', function () {
    $value = \Illuminate\Support\Facades\Schema::hasTable('platform_settings')
        ? \Illuminate\Support\Facades\DB::table('platform_settings')->where('key', 'maintenance_mode')->value('value')
        : null;
    $setting = $value ? json_decode($value, true) : null;

    return response()->json([
        'success' => true,
        'data' => is_array($setting) ? $setting : ['enabled' => false, 'message' => 'Talentry is temporarily under maintenance. Please try again later.'],
    ]);
});

Route::get('/ping', function () {
    return response()->json([
        'success' => true,
        'message' => 'pong',
        'data' => null,
    ]);
});

require __DIR__.'/api/auth.php';
require __DIR__.'/api/jobs.php';
require __DIR__.'/api/applications.php';
require __DIR__.'/api/assessment.php';
Route::get('/assessment-media/{result}/{asset}/{index?}', [\App\Http\Controllers\Api\AssessmentMediaController::class, 'show'])
    ->where(['asset' => 'video|evidence|frame', 'index' => '[0-9]+'])
    ->middleware('signed')
    ->name('assessment-media.show');
require __DIR__.'/api/workforce.php';
require __DIR__.'/api/users.php';
require __DIR__.'/api/tasks.php';
require __DIR__.'/api/public.php';
Route::middleware('auth:sanctum')->get('/dashboard', [\App\Http\Controllers\Api\DashboardController::class, 'show']);
// Dev-only routes (never registered outside the local environment)
if (app()->environment('local')) {
    require __DIR__.'/api/dev.php';
}

// Experimental: only registered when the feature flag is on
if (config('skillforce.features.model_trainer')) {
    require __DIR__.'/api/trainer.php';
}
