<?php

namespace Modules\SaaSAdmin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformAdminSecurityService;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PlatformAdministratorController extends Controller
{
    public function __construct(
        private readonly PlatformRbacService $rbac,
        private readonly PlatformAdminSecurityService $security
    ) {
    }

    private function actor(): PlatformAdmin
    {
        /** @var PlatformAdmin|null $user */
        $user = Auth::guard('platform')->user();
        if (! $user) {
            abort(401);
        }

        return $user;
    }

    private function authorizePermission(string $permission): PlatformAdmin
    {
        $actor = $this->actor();
        if (! $this->rbac->hasPermission($actor, $permission)) {
            abort(403, "Missing required platform permission: {$permission}");
        }

        return $actor;
    }

    public function index(Request $request): Response
    {
        $actor = $this->authorizePermission('administrators.view');

        $search = trim((string) $request->query('search', ''));
        $roleFilter = (string) $request->query('role', '');
        $statusFilter = (string) $request->query('status', '');
        $invitationFilter = (string) $request->query('invitation_status', '');
        $perPage = (int) $request->query('per_page', 10);
        if (! in_array($perPage, [10, 25, 50, 100], true)) {
            $perPage = 10;
        }
        $sortBy = (string) $request->query('sort_by', 'id');
        $sortDir = strtolower((string) $request->query('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';
        if (! in_array($sortBy, ['id', 'name', 'email', 'role', 'status', 'last_login_at', 'created_at'], true)) {
            $sortBy = 'id';
        }

        $query = PlatformAdmin::query();
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%");
            });
        }
        if ($roleFilter !== '') {
            $query->where('role', $roleFilter);
        }
        if ($statusFilter !== '') {
            $query->where('status', $statusFilter);
        }
        if ($invitationFilter !== '' && Schema::hasColumn('platform_admins', 'invitation_status')) {
            $query->where('invitation_status', $invitationFilter);
        }

        $roles = $this->rbac->getRoles();
        $roleMap = collect($roles)->keyBy('slug');

        $activeSessionCounts = Schema::hasTable('platform_admin_sessions')
            ? DB::table('platform_admin_sessions')
                ->whereNull('revoked_at')
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->selectRaw('platform_admin_id, COUNT(*) as total')
                ->groupBy('platform_admin_id')
                ->pluck('total', 'platform_admin_id')
            : collect();

        $paginated = $query->orderBy($sortBy, $sortDir)
            ->paginate($perPage, [
                'id', 'reference', 'name', 'email', 'phone', 'designation',
                'preferred_language', 'avatar_path', 'role', 'status',
                'is_protected', 'must_change_password', 'invitation_status',
                'last_login_at', 'created_at',
            ])
            ->withQueryString();

        $paginated->getCollection()->transform(function (PlatformAdmin $item) use ($roleMap, $activeSessionCounts) {
            $roleInfo = $roleMap->get($item->role);

            return [
                'id' => $item->id,
                'reference' => $item->reference ?: 'ADM-' . str_pad((string) $item->id, 6, '0', STR_PAD_LEFT),
                'name' => $item->name,
                'email' => $item->email,
                'phone' => $item->phone,
                'designation' => $item->designation,
                'preferred_language' => $item->preferred_language ?? 'en',
                'avatar_path' => $item->avatar_path,
                'role' => $item->role,
                'role_label' => $roleInfo['name'] ?? Str::title(str_replace('_', ' ', $item->role)),
                'status' => $item->status,
                'is_protected' => (bool) ($item->is_protected || $item->role === 'super_admin'),
                'must_change_password' => (bool) $item->must_change_password,
                'invitation_status' => $item->invitation_status ?? 'accepted',
                'last_login_at' => $item->last_login_at?->toIso8601String(),
                'active_sessions_count' => (int) ($activeSessionCounts[$item->id] ?? 0),
                'created_at' => $item->created_at?->toIso8601String(),
            ];
        });

        $totalAdmins = PlatformAdmin::count();
        $activeAdmins = PlatformAdmin::where('status', 'active')->count();
        $superAdmins = PlatformAdmin::where('role', 'super_admin')->where('status', 'active')->count();
        $suspendedAdmins = PlatformAdmin::where('status', 'suspended')->count();
        $pendingInvitations = Schema::hasTable('platform_admin_invitations')
            ? DB::table('platform_admin_invitations')->where('status', 'pending')->count()
            : 0;
        $validSessions = Schema::hasTable('platform_admin_sessions')
            ? DB::table('platform_admin_sessions')
                ->whereNull('revoked_at')
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->count()
            : 0;

        $roleDistribution = PlatformAdmin::query()
            ->selectRaw('role, COUNT(*) as count')
            ->groupBy('role')
            ->get()
            ->map(function ($row) use ($roleMap) {
                $info = $roleMap->get($row->role);

                return [
                    'role' => $row->role,
                    'label' => $info['name'] ?? Str::title(str_replace('_', ' ', $row->role)),
                    'count' => (int) $row->count,
                ];
            })
            ->values();

        $statusDistribution = [
            ['status' => 'active', 'label' => 'Active', 'count' => $activeAdmins],
            ['status' => 'pending', 'label' => 'Pending Invitation', 'count' => PlatformAdmin::where('status', 'pending')->count()],
            ['status' => 'suspended', 'label' => 'Suspended', 'count' => $suspendedAdmins],
        ];

        $activityTrend = DB::table('platform_audit_logs')
            ->where('created_at', '>=', now()->subDays(14))
            ->selectRaw('DATE(created_at) as day, action, COUNT(*) as total')
            ->groupBy('day', 'action')
            ->orderBy('day')
            ->get()
            ->groupBy('day')
            ->map(function ($rows, $day) {
                $signIns = $rows->where('action', 'platform_login_success')->sum('total');
                $failed = $rows->where('action', 'platform_login_failed')->sum('total');
                $roleChanges = $rows->where('action', 'platform_admin_role_changed')->sum('total');
                $revocations = $rows->where('action', 'platform_admin_session_revoked')->sum('total');
                $actions = $rows->sum('total');

                return [
                    'date' => $day,
                    'sign_ins' => (int) $signIns,
                    'failed_attempts' => (int) $failed,
                    'actions' => (int) $actions,
                    'role_changes' => (int) $roleChanges,
                    'revocations' => (int) $revocations,
                ];
            })
            ->values();

        $invitations = Schema::hasTable('platform_admin_invitations')
            ? DB::table('platform_admin_invitations')
                ->leftJoin('platform_admins as inviter', 'inviter.id', '=', 'platform_admin_invitations.invited_by')
                ->orderByDesc('platform_admin_invitations.id')
                ->limit(50)
                ->get([
                    'platform_admin_invitations.id',
                    'platform_admin_invitations.platform_admin_id',
                    'platform_admin_invitations.email',
                    'platform_admin_invitations.role_slug',
                    'platform_admin_invitations.status',
                    'platform_admin_invitations.expires_at',
                    'platform_admin_invitations.accepted_at',
                    'platform_admin_invitations.cancelled_at',
                    'platform_admin_invitations.delivery_error',
                    'platform_admin_invitations.created_at',
                    'inviter.name as invited_by_name',
                ])
            : collect();

        $sessions = Schema::hasTable('platform_admin_sessions')
            ? DB::table('platform_admin_sessions')
                ->join('platform_admins', 'platform_admins.id', '=', 'platform_admin_sessions.platform_admin_id')
                ->orderByDesc('platform_admin_sessions.last_activity_at')
                ->limit(50)
                ->get([
                    'platform_admin_sessions.id',
                    'platform_admin_sessions.platform_admin_id',
                    'platform_admins.name as admin_name',
                    'platform_admins.email as admin_email',
                    'platform_admin_sessions.ip_address',
                    'platform_admin_sessions.user_agent',
                    'platform_admin_sessions.last_activity_at',
                    'platform_admin_sessions.expires_at',
                    'platform_admin_sessions.revoked_at',
                    'platform_admin_sessions.created_at',
                ])
                ->map(fn ($s) => [
                    'id' => $s->id,
                    'platform_admin_id' => $s->platform_admin_id,
                    'admin_name' => $s->admin_name,
                    'admin_email' => $s->admin_email,
                    'masked_ip' => $s->ip_address ? preg_replace('/\.\d+$/', '.***', $s->ip_address) : '—',
                    'user_agent' => $s->user_agent,
                    'last_activity_at' => $s->last_activity_at,
                    'expires_at' => $s->expires_at,
                    'revoked_at' => $s->revoked_at,
                    'is_valid' => $s->revoked_at === null && ($s->expires_at === null || $s->expires_at > now()),
                ])
            : collect();

        $activityLogs = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
            ->orderByDesc('platform_audit_logs.id')
            ->limit(50)
            ->get([
                'platform_audit_logs.id',
                'platform_audit_logs.action',
                'platform_audit_logs.resource_type',
                'platform_audit_logs.resource_id',
                'platform_audit_logs.details',
                'platform_audit_logs.reason',
                'platform_audit_logs.result',
                'platform_audit_logs.ip_address',
                'platform_audit_logs.created_at',
                'actor.name as actor_name',
                'actor.email as actor_email',
            ]);

        return Inertia::render('platform/pages/Administrators', [
            'admin' => [
                'id' => $actor->id,
                'name' => $actor->name,
                'email' => $actor->email,
                'role' => $actor->role,
                'permissions' => $this->rbac->getPermissionsForAdmin($actor),
            ],
            'kpis' => [
                'total_administrators' => $totalAdmins,
                'active_administrators' => $activeAdmins,
                'super_administrators' => $superAdmins,
                'pending_invitations' => $pendingInvitations,
                'suspended_administrators' => $suspendedAdmins,
                'active_sessions' => $validSessions,
            ],
            'analytics' => [
                'activity_trend' => $activityTrend,
                'role_distribution' => $roleDistribution,
                'status_distribution' => $statusDistribution,
                'session_summary' => [
                    'valid_sessions' => $validSessions,
                    'revoked_sessions' => Schema::hasTable('platform_admin_sessions')
                        ? DB::table('platform_admin_sessions')->whereNotNull('revoked_at')->count()
                        : 0,
                    'sign_ins_14d' => DB::table('platform_audit_logs')
                        ->where('action', 'platform_login_success')
                        ->where('created_at', '>=', now()->subDays(14))
                        ->count(),
                    'failed_14d' => DB::table('platform_audit_logs')
                        ->where('action', 'platform_login_failed')
                        ->where('created_at', '>=', now()->subDays(14))
                        ->count(),
                ],
            ],
            'administrators' => $paginated,
            'roles' => $roles,
            'permissionCatalog' => $this->rbac->getPermissionCatalog(),
            'invitations' => $invitations,
            'sessions' => $sessions,
            'activityLogs' => $activityLogs,
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
                'status' => $statusFilter,
                'invitation_status' => $invitationFilter,
                'per_page' => $perPage,
                'sort_by' => $sortBy,
                'sort_dir' => $sortDir,
            ],
        ]);
    }

    public function show(int $administrator): JsonResponse
    {
        $this->authorizePermission('administrators.view');
        $target = PlatformAdmin::findOrFail($administrator);
        $roleInfo = $this->rbac->getRoleBySlug($target->role);

        $sessions = Schema::hasTable('platform_admin_sessions')
            ? DB::table('platform_admin_sessions')
                ->where('platform_admin_id', $target->id)
                ->orderByDesc('last_activity_at')
                ->limit(20)
                ->get(['id', 'ip_address', 'user_agent', 'last_activity_at', 'expires_at', 'revoked_at', 'created_at'])
            : collect();

        $invitations = Schema::hasTable('platform_admin_invitations')
            ? DB::table('platform_admin_invitations')
                ->where('platform_admin_id', $target->id)
                ->orderByDesc('id')
                ->limit(10)
                ->get(['id', 'email', 'role_slug', 'status', 'expires_at', 'accepted_at', 'cancelled_at', 'created_at'])
            : collect();

        $activity = DB::table('platform_audit_logs')
            ->where(function ($q) use ($target) {
                $q->where('admin_id', $target->id)
                    ->orWhere(function ($sub) use ($target) {
                        $sub->where('resource_type', 'PlatformAdmin')
                            ->where('resource_id', (string) $target->id);
                    });
            })
            ->orderByDesc('id')
            ->limit(25)
            ->get(['id', 'action', 'details', 'reason', 'result', 'ip_address', 'created_at']);

        return response()->json([
            'administrator' => [
                'id' => $target->id,
                'reference' => $target->reference ?: 'ADM-' . str_pad((string) $target->id, 6, '0', STR_PAD_LEFT),
                'name' => $target->name,
                'email' => $target->email,
                'phone' => $target->phone,
                'designation' => $target->designation,
                'preferred_language' => $target->preferred_language ?? 'en',
                'role' => $target->role,
                'role_label' => $roleInfo['name'] ?? $target->role,
                'status' => $target->status,
                'is_protected' => (bool) ($target->is_protected || $target->role === 'super_admin'),
                'must_change_password' => (bool) $target->must_change_password,
                'invitation_status' => $target->invitation_status ?? 'accepted',
                'last_login_at' => $target->last_login_at?->toIso8601String(),
                'created_at' => $target->created_at?->toIso8601String(),
                'permissions' => $this->rbac->getPermissionsForAdmin($target),
            ],
            'sessions' => $sessions,
            'invitations' => $invitations,
            'activity' => $activity,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.create');
        $validRoles = collect($this->rbac->getRoles())->pluck('slug')->all();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:platform_admins,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'designation' => ['nullable', 'string', 'max:100'],
            'preferred_language' => ['nullable', Rule::in(['en', 'bn'])],
            'role' => ['required', Rule::in($validRoles)],
            'activation_mode' => ['nullable', Rule::in(['invitation', 'temporary_password'])],
            'password' => ['required_if:activation_mode,temporary_password', 'nullable', 'string', 'min:8', 'confirmed'],
            'avatar' => ['nullable', 'image', 'max:2048'],
        ]);

        $this->security->createAdministrator(
            $actor,
            $validated,
            $request->file('avatar'),
            $request->ip()
        );

        return back()->with('status', 'admin-created');
    }

    public function update(Request $request, int $administrator): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.update');
        $target = PlatformAdmin::findOrFail($administrator);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30'],
            'designation' => ['nullable', 'string', 'max:100'],
            'preferred_language' => ['nullable', Rule::in(['en', 'bn'])],
        ]);

        $previous = [
            'name' => $target->name,
            'phone' => $target->phone,
            'designation' => $target->designation,
            'preferred_language' => $target->preferred_language,
        ];

        $target->fill($validated);
        $target->save();

        $this->security->recordAudit(
            $actor,
            'platform_admin_updated',
            $target,
            "Updated profile metadata for {$target->email}",
            $request->ip(),
            $previous,
            $validated
        );

        return back()->with('status', 'admin-updated');
    }

    public function changeRole(Request $request, int $administrator): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.manage_access');
        $target = PlatformAdmin::findOrFail($administrator);
        $validRoles = collect($this->rbac->getRoles())->pluck('slug')->all();

        $validated = $request->validate([
            'role' => ['required', Rule::in($validRoles)],
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        $this->security->changeRole($actor, $target, $validated['role'], $validated['reason'], $request->ip());

        return back()->with('status', 'role-changed');
    }

    public function suspend(Request $request, int $administrator): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.suspend');
        $target = PlatformAdmin::findOrFail($administrator);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        $this->security->suspend($actor, $target, $validated['reason'], $request->ip());

        return back()->with('status', 'admin-suspended');
    }

    public function reactivate(Request $request, int $administrator): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.suspend');
        $target = PlatformAdmin::findOrFail($administrator);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $this->security->reactivate($actor, $target, $validated['reason'] ?? 'Administrative reactivation', $request->ip());

        return back()->with('status', 'admin-reactivated');
    }

    public function toggle(Request $request, int $id): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.suspend');
        $target = PlatformAdmin::findOrFail($id);

        if ($target->isActive()) {
            $this->security->suspend($actor, $target, 'Toggled via administrator directory', $request->ip());
        } else {
            $this->security->reactivate($actor, $target, 'Toggled via administrator directory', $request->ip());
        }

        return back();
    }

    public function sendPasswordReset(Request $request, int $administrator): RedirectResponse
    {
        $actor = $this->authorizePermission('security.password_reset');
        $target = PlatformAdmin::findOrFail($administrator);

        $target->must_change_password = true;
        $target->save();

        $this->security->recordAudit(
            $actor,
            'platform_admin_password_reset_requested',
            $target,
            "Triggered password reset requirement for {$target->email}",
            $request->ip()
        );

        return back()->with('status', 'password-reset-triggered');
    }

    public function revokeSession(Request $request, int $sessionId): RedirectResponse
    {
        $actor = $this->authorizePermission('security.sessions.revoke');
        $this->security->revokeSession($actor, $sessionId, $request->ip());

        return back()->with('status', 'session-revoked');
    }

    public function resendInvitation(Request $request, int $invitationId): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.create');
        $this->security->resendInvitation($actor, $invitationId, $request->ip());

        return back()->with('status', 'invitation-resent');
    }

    public function cancelInvitation(Request $request, int $invitationId): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.create');
        $this->security->cancelInvitation($actor, $invitationId, $request->ip());

        return back()->with('status', 'invitation-cancelled');
    }

    public function storeRole(Request $request): RedirectResponse
    {
        $actor = $this->authorizePermission('administrators.manage_access');
        $allPermissions = $this->rbac->getAllPermissionKeys();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'privilege_level' => ['required', 'integer', 'min:1', 'max:90'],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => [Rule::in($allPermissions)],
        ]);

        $slug = Str::slug($validated['name'], '_');
        if (DB::table('platform_roles')->where('slug', $slug)->exists()) {
            $slug .= '_' . Str::lower(Str::random(4));
        }

        DB::table('platform_roles')->insert([
            'slug' => $slug,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'privilege_level' => $validated['privilege_level'],
            'is_system' => false,
            'is_archived' => false,
            'permissions' => json_encode(array_values(array_unique($validated['permissions']))),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->security->recordAudit(
            $actor,
            'platform_role_created',
            null,
            "Created custom platform role '{$validated['name']}' ({$slug})",
            $request->ip()
        );

        return back()->with('status', 'role-created');
    }

    public function evaluateAccess(Request $request): JsonResponse
    {
        $this->authorizePermission('administrators.view');

        $validated = $request->validate([
            'administrator_id' => ['required', 'integer', 'exists:platform_admins,id'],
            'permission' => ['required', 'string', Rule::in($this->rbac->getAllPermissionKeys())],
        ]);

        $target = PlatformAdmin::findOrFail($validated['administrator_id']);

        return response()->json($this->rbac->evaluateEffectiveAccess($target, $validated['permission']));
    }

    public function export(Request $request): StreamedResponse
    {
        $actor = $this->authorizePermission('administrators.export');

        $this->security->recordAudit(
            $actor,
            'platform_admin_exported',
            null,
            'Exported platform administrator directory CSV',
            $request->ip()
        );

        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Reference', 'Name', 'Email', 'Role', 'Status', 'Invitation Status', 'Last Login', 'Created At']);
            PlatformAdmin::orderBy('id')->chunk(100, function ($rows) use ($out) {
                foreach ($rows as $row) {
                    fputcsv($out, [
                        $row->reference ?? 'ADM-' . $row->id,
                        $row->name,
                        $row->email,
                        $row->role,
                        $row->status,
                        $row->invitation_status ?? 'accepted',
                        $row->last_login_at?->toIso8601String() ?? '',
                        $row->created_at?->toIso8601String() ?? '',
                    ]);
                }
            });
            fclose($out);
        }, 'platform-administrators-' . now()->format('Y-m-d') . '.csv');
    }
}
