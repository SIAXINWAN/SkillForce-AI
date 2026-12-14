<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MaintenanceModeController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $this->current()]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);
        $data = [
            'enabled' => (bool) $validated['enabled'],
            'message' => trim($validated['message'] ?? '') ?: 'Talentry is temporarily under maintenance. Please try again later.',
        ];

        DB::table('platform_settings')->updateOrInsert(
            ['key' => 'maintenance_mode'],
            ['value' => json_encode($data), 'updated_at' => now(), 'created_at' => now()],
        );

        return response()->json(['success' => true, 'message' => 'Maintenance mode updated.', 'data' => $data]);
    }

    private function current(): array
    {
        $value = DB::table('platform_settings')->where('key', 'maintenance_mode')->value('value');
        $data = $value ? json_decode($value, true) : null;

        return is_array($data) ? $data : ['enabled' => false, 'message' => 'Talentry is temporarily under maintenance. Please try again later.'];
    }
}
