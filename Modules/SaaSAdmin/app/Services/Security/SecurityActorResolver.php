<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\Auth;

class SecurityActorResolver
{
    public function resolve(): array
    {
        try {
            if (Auth::guard('platform')->check()) {
                $admin = Auth::guard('platform')->user();

                return [
                    'actor_type' => 'platform_admin',
                    'actor_id' => $admin->id,
                    'snapshot' => [
                        'authenticated' => true,
                        'guard' => 'platform',
                        'user_id' => $admin->id,
                        'name' => $admin->name,
                        'email' => $admin->email,
                        'role' => $admin->role,
                        'account_status' => $admin->status,
                        'captured_at' => now()->toIso8601String(),
                    ],
                ];
            }

            if (Auth::guard('web')->check()) {
                $user = Auth::guard('web')->user();
                $business = method_exists($user, 'business') ? $user->business : null;

                return [
                    'actor_type' => 'tenant_user',
                    'actor_id' => $user->id,
                    'snapshot' => [
                        'authenticated' => true,
                        'guard' => 'web',
                        'user_id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'phone' => $user->phone ?? $user->mobile ?? $business?->phone ?? null,
                        'address' => $user->address ?? $business?->address ?? null,
                        'role' => $user->role ?? 'user',
                        'module' => $business?->module ?? (request()->segment(1) ?: 'Grocery'),
                        'business_id' => $user->business_id ?? $business?->id ?? null,
                        'business_name' => $business?->name ?? null,
                        'shop_id' => $user->shop_id ?? null,
                        'account_status' => $user->status ?? 'active',
                        'captured_at' => now()->toIso8601String(),
                    ],
                ];
            }
        } catch (\Throwable) {
            // Session/auth may be unavailable before web middleware runs
        }

        return [
            'actor_type' => 'unauthenticated',
            'actor_id' => null,
            'snapshot' => [
                'authenticated' => false,
                'name' => 'Unknown visitor',
                'authentication_context' => 'Authentication context unavailable',
                'captured_at' => now()->toIso8601String(),
            ],
        ];
    }
}
