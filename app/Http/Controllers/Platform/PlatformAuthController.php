<?php

namespace App\Http\Controllers\Platform;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PlatformAuthController extends Controller
{
    public function showLogin(): Response|RedirectResponse
    {
        if (Auth::guard('platform')->check()) {
            return redirect()->route('platform.dashboard');
        }

        return Inertia::render('platform/pages/Login');
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $throttleKey = 'platform-login:' . strtolower($credentials['email']) . '|' . $request->ip();
        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            throw ValidationException::withMessages([
                'email' => ['Too many login attempts. Please try again shortly.'],
            ]);
        }

        if (! Auth::guard('platform')->attempt(
            ['email' => $credentials['email'], 'password' => $credentials['password'], 'status' => 'active'],
            $request->boolean('remember')
        )) {
            RateLimiter::hit($throttleKey, 60);

            DB::table('platform_audit_logs')->insert([
                'admin_id' => null,
                'action' => 'platform_login_failed',
                'resource_type' => 'PlatformAdmin',
                'details' => 'Failed platform login attempt for ' . $credentials['email'],
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            throw ValidationException::withMessages([
                'email' => ['Invalid platform administrator credentials or inactive account.'],
            ]);
        }

        RateLimiter::clear($throttleKey);
        $request->session()->regenerate();

        $admin = Auth::guard('platform')->user();
        $admin->forceFill(['last_login_at' => now()])->save();

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $admin->id,
            'action' => 'platform_login_success',
            'resource_type' => 'PlatformAdmin',
            'resource_id' => (string) $admin->id,
            'details' => "Signed in as {$admin->email}",
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return redirect()->intended(route('platform.dashboard'));
    }

    public function logout(Request $request): RedirectResponse
    {
        $admin = Auth::guard('platform')->user();
        if ($admin) {
            DB::table('platform_audit_logs')->insert([
                'admin_id' => $admin->id,
                'action' => 'platform_logout',
                'resource_type' => 'PlatformAdmin',
                'resource_id' => (string) $admin->id,
                'details' => "Signed out {$admin->email}",
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        Auth::guard('platform')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('platform.login');
    }
}
