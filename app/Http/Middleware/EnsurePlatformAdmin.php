<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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

        return $next($request);
    }
}
