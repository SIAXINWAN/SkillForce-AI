<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class DevController extends Controller
{
    // Reset the whole database back to the seeded state (local development only)
    public function reset(Request $request): JsonResponse
    {
        abort_unless(app()->environment('local'), 404);

        $request->validate([
            'confirm' => ['required', 'in:RESET'],
        ]);

        Artisan::call('migrate:fresh', ['--seed' => true, '--force' => true]);

        return $this->success(null, 'Database reset to seed data. Please log in again.');
    }
}
