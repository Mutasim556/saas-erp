<?php

namespace App\Providers;

use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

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
        Event::listen(Login::class, function (Login $event) {
            if (! Schema::hasTable('grocery_login_events')) {
                return;
            }

            $user = $event->user;
            $businessId = method_exists($user, 'businesses')
                ? ($user->businesses()->first()?->id ?? 0)
                : 0;

            DB::table('grocery_login_events')->insert([
                'business_id' => $businessId,
                'user_id' => $user->getAuthIdentifier(),
                'identifier' => $user->email ?? (string) $user->getAuthIdentifier(),
                'result' => 'success',
                'ip_address' => request()?->ip(),
                'user_agent' => substr((string) request()?->userAgent(), 0, 500),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        Event::listen(Failed::class, function (Failed $event) {
            if (! Schema::hasTable('grocery_login_events')) {
                return;
            }

            $user = $event->user;
            $businessId = ($user && method_exists($user, 'businesses'))
                ? ($user->businesses()->first()?->id ?? 0)
                : 0;

            $identifier = is_array($event->credentials)
                ? (string) ($event->credentials['email'] ?? $event->credentials['username'] ?? 'unknown')
                : 'unknown';

            DB::table('grocery_login_events')->insert([
                'business_id' => $businessId,
                'user_id' => $user?->getAuthIdentifier(),
                'identifier' => $identifier,
                'result' => 'failed',
                'ip_address' => request()?->ip(),
                'user_agent' => substr((string) request()?->userAgent(), 0, 500),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        Event::listen(Logout::class, function (Logout $event) {
            if (! Schema::hasTable('grocery_login_events') || ! $event->user) {
                return;
            }

            $user = $event->user;
            $businessId = method_exists($user, 'businesses')
                ? ($user->businesses()->first()?->id ?? 0)
                : 0;

            DB::table('grocery_login_events')->insert([
                'business_id' => $businessId,
                'user_id' => $user->getAuthIdentifier(),
                'identifier' => $user->email ?? (string) $user->getAuthIdentifier(),
                'result' => 'logout',
                'ip_address' => request()?->ip(),
                'user_agent' => substr((string) request()?->userAgent(), 0, 500),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });
    }
}
