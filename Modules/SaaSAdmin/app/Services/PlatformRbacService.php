<?php

namespace Modules\SaaSAdmin\Services;

use App\Models\PlatformAdmin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class PlatformRbacService
{
    public const SYSTEM_ROLES = [
        'super_admin',
        'platform_admin',
        'business_management_admin',
        'support_admin',
        'auditor',
    ];

    public function getPermissionCatalog(): array
    {
        return [
            [
                'group' => 'business_management',
                'label' => 'Business Management',
                'permissions' => [
                    ['key' => 'businesses.view', 'label' => 'View Businesses'],
                    ['key' => 'businesses.create', 'label' => 'Create Businesses'],
                    ['key' => 'businesses.update', 'label' => 'Update Businesses'],
                    ['key' => 'businesses.approve', 'label' => 'Approve Onboarding'],
                    ['key' => 'businesses.suspend', 'label' => 'Suspend & Reactivate Businesses'],
                    ['key' => 'businesses.export', 'label' => 'Export Business Directory'],
                ],
            ],
            [
                'group' => 'platform_analytics',
                'label' => 'Platform Analytics',
                'permissions' => [
                    ['key' => 'analytics.view', 'label' => 'View Platform Analytics'],
                    ['key' => 'analytics.export', 'label' => 'Export Analytics Reports'],
                ],
            ],
            [
                'group' => 'administrator_management',
                'label' => 'Administrator Management',
                'permissions' => [
                    ['key' => 'administrators.view', 'label' => 'View Administrators'],
                    ['key' => 'administrators.create', 'label' => 'Create & Invite Administrators'],
                    ['key' => 'administrators.update', 'label' => 'Edit Administrator Profiles'],
                    ['key' => 'administrators.suspend', 'label' => 'Suspend & Reactivate Administrators'],
                    ['key' => 'administrators.manage_access', 'label' => 'Manage Roles & Permissions'],
                    ['key' => 'administrators.assign_privileges', 'label' => 'Assign Privileged Roles'],
                    ['key' => 'administrators.export', 'label' => 'Export Administrator Directory'],
                ],
            ],
            [
                'group' => 'security',
                'label' => 'Security & Sessions',
                'permissions' => [
                    ['key' => 'security.sessions.view', 'label' => 'View Active Sessions'],
                    ['key' => 'security.sessions.revoke', 'label' => 'Revoke Administrator Sessions'],
                    ['key' => 'security.password_reset', 'label' => 'Trigger Password Resets'],
                ],
            ],
            [
                'group' => 'audit',
                'label' => 'Audit & Governance',
                'permissions' => [
                    ['key' => 'audit.view', 'label' => 'View Administrative Audit Logs'],
                    ['key' => 'audit.export', 'label' => 'Export Audit Logs'],
                ],
            ],
            [
                'group' => 'platform_settings',
                'label' => 'Platform Settings',
                'permissions' => [
                    ['key' => 'settings.view', 'label' => 'View Platform Settings'],
                    ['key' => 'settings.update', 'label' => 'Update Platform Settings'],
                ],
            ],
        ];
    }

    public function getAllPermissionKeys(): array
    {
        $keys = [];
        foreach ($this->getPermissionCatalog() as $group) {
            foreach ($group['permissions'] as $perm) {
                $keys[] = $perm['key'];
            }
        }

        return $keys;
    }

    public function ensureDefaultRolesSeeded(): void
    {
        if (! Schema::hasTable('platform_roles')) {
            return;
        }

        $allKeys = $this->getAllPermissionKeys();
        $defaults = [
            [
                'slug' => 'super_admin',
                'name' => 'Super Administrator',
                'description' => 'Unrestricted platform governance, RBAC, security, and privileged account control.',
                'privilege_level' => 100,
                'is_system' => true,
                'permissions' => $allKeys,
            ],
            [
                'slug' => 'platform_admin',
                'name' => 'Platform Administrator',
                'description' => 'Full business operations, analytics, and standard administrator oversight.',
                'privilege_level' => 80,
                'is_system' => true,
                'permissions' => array_values(array_filter($allKeys, fn ($k) => ! in_array($k, [
                    'administrators.assign_privileges',
                    'settings.update',
                ], true))),
            ],
            [
                'slug' => 'business_management_admin',
                'name' => 'Business Management Administrator',
                'description' => 'Manages tenant businesses, onboarding approvals, and business lifecycle.',
                'privilege_level' => 60,
                'is_system' => true,
                'permissions' => [
                    'businesses.view',
                    'businesses.create',
                    'businesses.update',
                    'businesses.approve',
                    'businesses.suspend',
                    'businesses.export',
                    'analytics.view',
                ],
            ],
            [
                'slug' => 'support_admin',
                'name' => 'Support Administrator',
                'description' => 'Assists tenant businesses and reviews sessions without privileged mutations.',
                'privilege_level' => 40,
                'is_system' => true,
                'permissions' => [
                    'businesses.view',
                    'analytics.view',
                    'administrators.view',
                    'security.sessions.view',
                    'audit.view',
                ],
            ],
            [
                'slug' => 'auditor',
                'name' => 'Read-only Auditor',
                'description' => 'Read-only compliance, audit log, and effective access inspection.',
                'privilege_level' => 20,
                'is_system' => true,
                'permissions' => [
                    'businesses.view',
                    'analytics.view',
                    'administrators.view',
                    'security.sessions.view',
                    'audit.view',
                    'audit.export',
                    'settings.view',
                ],
            ],
        ];

        foreach ($defaults as $role) {
            $exists = DB::table('platform_roles')->where('slug', $role['slug'])->exists();
            if (! $exists) {
                DB::table('platform_roles')->insert([
                    'slug' => $role['slug'],
                    'name' => $role['name'],
                    'description' => $role['description'],
                    'privilege_level' => $role['privilege_level'],
                    'is_system' => $role['is_system'],
                    'is_archived' => false,
                    'permissions' => json_encode($role['permissions']),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function getRoles(): array
    {
        $this->ensureDefaultRolesSeeded();

        if (! Schema::hasTable('platform_roles')) {
            return [];
        }

        $counts = PlatformAdmin::query()
            ->selectRaw('role, COUNT(*) as total')
            ->groupBy('role')
            ->pluck('total', 'role');

        return DB::table('platform_roles')
            ->orderByDesc('privilege_level')
            ->orderBy('name')
            ->get()
            ->map(function ($role) use ($counts) {
                $permissions = json_decode($role->permissions ?? '[]', true) ?: [];

                return [
                    'id' => $role->id,
                    'slug' => $role->slug,
                    'name' => $role->name,
                    'description' => $role->description,
                    'privilege_level' => (int) $role->privilege_level,
                    'is_system' => (bool) $role->is_system,
                    'is_archived' => (bool) $role->is_archived,
                    'permissions' => $permissions,
                    'permission_count' => count($permissions),
                    'assigned_count' => (int) ($counts[$role->slug] ?? 0),
                ];
            })
            ->all();
    }

    public function getRoleBySlug(string $slug): ?array
    {
        $roles = $this->getRoles();
        foreach ($roles as $role) {
            if ($role['slug'] === $slug) {
                return $role;
            }
        }

        return null;
    }

    public function getPermissionsForAdmin(PlatformAdmin $admin): array
    {
        $role = $this->getRoleBySlug($admin->role);
        if (! $role) {
            return $admin->isSuperAdmin() ? $this->getAllPermissionKeys() : [];
        }

        return $role['permissions'];
    }

    public function hasPermission(PlatformAdmin $admin, string $permission): bool
    {
        if (! $admin->isActive()) {
            return false;
        }

        if ($admin->isSuperAdmin()) {
            return true;
        }

        return in_array($permission, $this->getPermissionsForAdmin($admin), true);
    }

    public function canDelegateRole(PlatformAdmin $actor, string $targetRoleSlug): bool
    {
        if (! $actor->isActive()) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if (! $this->hasPermission($actor, 'administrators.manage_access')) {
            return false;
        }

        $actorRole = $this->getRoleBySlug($actor->role);
        $targetRole = $this->getRoleBySlug($targetRoleSlug);

        if (! $actorRole || ! $targetRole) {
            return false;
        }

        if ($targetRoleSlug === 'super_admin') {
            return false;
        }

        return $targetRole['privilege_level'] < $actorRole['privilege_level'];
    }

    public function evaluateEffectiveAccess(PlatformAdmin $admin, string $permission): array
    {
        $role = $this->getRoleBySlug($admin->role);
        $hasPerm = in_array($permission, $this->getPermissionsForAdmin($admin), true);

        if (! $admin->isActive()) {
            return [
                'decision' => 'denied',
                'reason' => "Account status is '{$admin->status}'. Only active accounts can authenticate or execute actions.",
                'account_status' => $admin->status,
                'authentication_eligible' => false,
                'assigned_role' => $role['name'] ?? $admin->role,
                'required_permission' => $permission,
            ];
        }

        if ($admin->isSuperAdmin()) {
            return [
                'decision' => 'allowed',
                'reason' => 'Super Administrator holds unrestricted platform governance privileges.',
                'account_status' => $admin->status,
                'authentication_eligible' => true,
                'assigned_role' => $role['name'] ?? $admin->role,
                'required_permission' => $permission,
            ];
        }

        return [
            'decision' => $hasPerm ? 'allowed' : 'denied',
            'reason' => $hasPerm
                ? "Granted via assigned role '{$role['name']}'."
                : "Assigned role '" . ($role['name'] ?? $admin->role) . "' does not include '{$permission}'.",
            'account_status' => $admin->status,
            'authentication_eligible' => true,
            'assigned_role' => $role['name'] ?? $admin->role,
            'required_permission' => $permission,
        ];
    }
}
