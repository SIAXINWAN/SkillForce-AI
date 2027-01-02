<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class EnsurePlatformAvailable
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->is('api/*') || $request->is('api/admin/*') || $request->is('api/auth/*') || $request->is('api/ping')) {
            return $next($request);
        }

        if (! Schema::hasTable('platform_settings')) {
            return $next($request);
        }

        $setting = DB::table('platform_settings')->where('key', 'maintenance_mode')->value('value');
        $maintenance = $setting ? json_decode($setting, true) : null;

        if (! is_array($maintenance) || ! ($maintenance['enabled'] ?? false)) {
            return $next($request);
        }

        if ($request->user()?->role === 'superadmin') {
            return $next($request);
        }

        return response()->json([
            'success' => false,
            'message' => $maintenance['message'] ?: 'Talentry is temporarily under maintenance. Please try again later.',
            'notice' => $maintenance['message'] ?: 'Talentry is temporarily under maintenance. Please try again later.',
            'maintenance' => true,
            'errors' => null,
        ], 503, ['Retry-After' => '3600']);
    }
}
