<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class EnsurePlatformAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = Auth::guard('platform')->user();

        if (! $admin || ! $admin->isActive()) {
            if ($admin && ! $admin->isActive()) {
                Auth::guard('platform')->logout();
            }

            if ($request->expectsJson()) {
                return response()->json(['message' => 'Platform administrator authentication required.'], 401);
            }

            return redirect()->route('platform.login');
        }

        if ($request->hasSession() && Schema::hasTable('platform_admin_sessions')) {
            $sessionId = $request->session()->getId();
            $existing = DB::table('platform_admin_sessions')
                ->where('platform_admin_id', $admin->id)
                ->where('session_id', $sessionId)
                ->first();

            if ($existing && $existing->revoked_at !== null) {
                Auth::guard('platform')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                if ($request->expectsJson()) {
                    return response()->json(['message' => 'Platform session has been revoked.'], 401);
                }

                return redirect()->route('platform.login');
            }

            $expiresAt = now()->addMinutes((int) config('session.lifetime', 120));
            if ($existing) {
                DB::table('platform_admin_sessions')
                    ->where('id', $existing->id)
                    ->update([
                        'ip_address' => $request->ip(),
                        'user_agent' => substr((string) $request->userAgent(), 0, 500),
                        'last_activity_at' => now(),
                        'expires_at' => $expiresAt,
                        'updated_at' => now(),
                    ]);
            } else {
                DB::table('platform_admin_sessions')->insert([
                    'platform_admin_id' => $admin->id,
                    'session_id' => $sessionId,
                    'ip_address' => $request->ip(),
                    'user_agent' => substr((string) $request->userAgent(), 0, 500),
                    'last_activity_at' => now(),
                    'expires_at' => $expiresAt,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        return $next($request);
    }
}
