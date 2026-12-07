<?php

namespace Modules\SaaSAdmin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformActivityService;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PlatformActivityController extends Controller
{
    public function __construct(
        private readonly PlatformActivityService $activityService,
        private readonly PlatformRbacService $rbac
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
        $actor = $this->authorizePermission('audit.view');

        $search = trim((string) $request->query('search', ''));
        $category = (string) $request->query('category', '');
        $result = (string) $request->query('result', '');
        $adminId = (string) $request->query('admin_id', '');
        $dateFrom = (string) $request->query('date_from', '');
        $dateTo = (string) $request->query('date_to', '');
        $perPage = (int) $request->query('per_page', 10);
        if (! in_array($perPage, [10, 25, 50, 100], true)) {
            $perPage = 10;
        }

        $query = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('platform_audit_logs.action', 'like', "%{$search}%")
                    ->orWhere('platform_audit_logs.details', 'like', "%{$search}%")
                    ->orWhere('actor.name', 'like', "%{$search}%")
                    ->orWhere('actor.email', 'like', "%{$search}%");
            });
        }

        if ($category !== '') {
            match ($category) {
                'authentication' => $query->whereIn('platform_audit_logs.action', [
                    'platform_login_success', 'platform_login_failed', 'platform_logout',
                ]),
                'administrator_management' => $query->where('platform_audit_logs.action', 'like', 'platform_admin_%')
                    ->whereNotIn('platform_audit_logs.action', ['platform_admin_suspended', 'platform_admin_session_revoked']),
                'business_management' => $query->where('platform_audit_logs.action', 'like', 'business_%'),
                'configuration' => $query->where('platform_audit_logs.action', 'like', 'platform_settings_%'),
                'security' => $query->whereIn('platform_audit_logs.action', [
                    'platform_login_failed', 'platform_admin_suspended', 'platform_admin_session_revoked', 'platform_admin_password_reset_requested',
                ]),
                default => null,
            };
        }

        if ($result !== '') {
            if ($result === 'failed') {
                $query->where(function ($q) {
                    $q->where('platform_audit_logs.result', 'failed')
                        ->orWhere('platform_audit_logs.action', 'platform_login_failed');
                });
            } elseif ($result === 'successful') {
                $query->where('platform_audit_logs.action', '!=', 'platform_login_failed')
                    ->where(function ($q) {
                        $q->whereNull('platform_audit_logs.result')
                            ->orWhereIn('platform_audit_logs.result', ['success', 'successful']);
                    });
            } else {
                $query->where('platform_audit_logs.result', $result);
            }
        }

        if ($adminId !== '') {
            $query->where('platform_audit_logs.admin_id', (int) $adminId);
        }
        if ($dateFrom !== '') {
            $query->whereDate('platform_audit_logs.created_at', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('platform_audit_logs.created_at', '<=', $dateTo);
        }

        $paginated = $query->orderByDesc('platform_audit_logs.id')
            ->paginate($perPage, [
                'platform_audit_logs.id',
                'platform_audit_logs.admin_id',
                'platform_audit_logs.action',
                'platform_audit_logs.resource_type',
                'platform_audit_logs.resource_id',
                'platform_audit_logs.details',
                'platform_audit_logs.reason',
                'platform_audit_logs.result',
                'platform_audit_logs.ip_address',
                'platform_audit_logs.correlation_id',
                'platform_audit_logs.created_at',
                'actor.name as actor_name',
                'actor.email as actor_email',
            ])
            ->withQueryString();

        $paginated->getCollection()->transform(fn ($row) => $this->activityService->formatEventRow($row));

        return Inertia::render('platform/pages/Activity', [
            'admin' => [
                'id' => $actor->id,
                'name' => $actor->name,
                'email' => $actor->email,
                'role' => $actor->role,
                'permissions' => $this->rbac->getPermissionsForAdmin($actor),
            ],
            'analytics' => $this->activityService->getAnalytics(),
            'events' => $paginated,
            'administratorsList' => PlatformAdmin::orderBy('name')->get(['id', 'name', 'email']),
            'filters' => [
                'search' => $search,
                'category' => $category,
                'result' => $result,
                'admin_id' => $adminId,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function show(int $event): JsonResponse
    {
        $this->authorizePermission('audit.view');

        $row = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
            ->where('platform_audit_logs.id', $event)
            ->first([
                'platform_audit_logs.*',
                'actor.name as actor_name',
                'actor.email as actor_email',
            ]);

        if (! $row) {
            abort(404, 'Audit event not found.');
        }

        $formatted = $this->activityService->formatEventRow($row);
        $previous = $row->previous_state ? $this->activityService->redactArray(json_decode($row->previous_state, true)) : null;
        $new = $row->new_state ? $this->activityService->redactArray(json_decode($row->new_state, true)) : null;

        $related = collect();
        if (! empty($row->correlation_id)) {
            $related = DB::table('platform_audit_logs')
                ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
                ->where('platform_audit_logs.correlation_id', $row->correlation_id)
                ->where('platform_audit_logs.id', '!=', $row->id)
                ->orderBy('platform_audit_logs.id')
                ->limit(10)
                ->get([
                    'platform_audit_logs.id',
                    'platform_audit_logs.admin_id',
                    'platform_audit_logs.action',
                    'platform_audit_logs.resource_type',
                    'platform_audit_logs.resource_id',
                    'platform_audit_logs.details',
                    'platform_audit_logs.reason',
                    'platform_audit_logs.result',
                    'platform_audit_logs.ip_address',
                    'platform_audit_logs.correlation_id',
                    'platform_audit_logs.created_at',
                    'actor.name as actor_name',
                    'actor.email as actor_email',
                ])
                ->map(fn ($r) => $this->activityService->formatEventRow($r));
        }

        return response()->json([
            'event' => $formatted,
            'changes' => [
                'previous' => $previous,
                'new' => $new,
            ],
            'related_events' => $related,
            'technical' => [
                'stored_id' => $row->id,
                'raw_action' => $row->action,
                'source_module' => 'SaaSAdmin',
                'correlation_id' => $row->correlation_id,
                'canonical_timestamp' => $row->created_at,
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $actor = $this->authorizePermission('audit.export');

        $sanitizeCsv = static function (?string $value): string {
            $v = (string) ($value ?? '');
            if ($v !== '' && in_array($v[0], ['=', '+', '-', '@'], true)) {
                return "'" . $v;
            }

            return $v;
        };

        return response()->streamDownload(function () use ($sanitizeCsv) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Reference', 'Event', 'Category', 'Actor', 'Result', 'Resource', 'Details', 'Timestamp']);
            DB::table('platform_audit_logs')
                ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
                ->orderByDesc('platform_audit_logs.id')
                ->limit(1000)
                ->get([
                    'platform_audit_logs.*',
                    'actor.name as actor_name',
                    'actor.email as actor_email',
                ])
                ->each(function ($row) use ($out, $sanitizeCsv) {
                    $f = $this->activityService->formatEventRow($row);
                    fputcsv($out, [
                        $f['reference'],
                        $sanitizeCsv($f['label']),
                        $sanitizeCsv($f['category_label']),
                        $sanitizeCsv($f['actor_name']),
                        $f['result'],
                        $sanitizeCsv(trim(($f['resource_type'] ?? '') . ' #' . ($f['resource_id'] ?? ''))),
                        $sanitizeCsv($f['details']),
                        $f['created_at'],
                    ]);
                });
            fclose($out);
        }, 'platform-activity-' . now()->format('Y-m-d') . '.csv');
    }
}
