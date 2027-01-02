<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Models\OrderAssignment;
use App\Observers\OrderAssignmentObserver;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        OrderAssignment::observe(OrderAssignmentObserver::class);

        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(5)->by('login:'.strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(30)->by('login-ip:'.$request->ip()),
        ]);

        RateLimiter::for('registration-otp-send', fn (Request $request) => [
            Limit::perMinute(5)->by('otp-send-email:'.strtolower((string) $request->input('email'))),
            Limit::perHour(20)->by('otp-send-ip:'.$request->ip()),
        ]);

        RateLimiter::for('registration-otp-verify', fn (Request $request) => [
            Limit::perMinutes(10, 5)->by('otp-verify-email:'.strtolower((string) $request->input('email'))),
            Limit::perMinute(30)->by('otp-verify-ip:'.$request->ip()),
        ]);

        RateLimiter::for('password-reset-request', fn (Request $request) => [
            Limit::perHour(3)->by('reset-email:'.strtolower((string) $request->input('email'))),
            Limit::perHour(20)->by('reset-ip:'.$request->ip()),
        ]);

        RateLimiter::for('password-reset-complete', fn (Request $request) => [
            Limit::perMinute(5)->by('reset-complete-email:'.strtolower((string) $request->input('email'))),
            Limit::perMinute(30)->by('reset-complete-ip:'.$request->ip()),
        ]);
    }
}
