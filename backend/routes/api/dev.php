<?php

use App\Http\Controllers\Api\DevController;
use Illuminate\Support\Facades\Route;

// Dev-only routes, registered only when APP_ENV=local (see routes/api.php)
Route::middleware(['auth:sanctum', 'role:superadmin'])
    ->post('dev/reset', [DevController::class, 'reset']);
