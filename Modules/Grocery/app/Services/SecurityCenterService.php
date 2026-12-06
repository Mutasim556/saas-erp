<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SecurityCenterService
{
    public function dashboard(int $businessId): array
    {
        $successLogins = Schema::hasTable('grocery_login_events')
            ? DB::table('grocery_login_events')->where('business_id', $businessId)->where('result', 'success')->count()
            : 0;
        $failedLogins = Schema::hasTable('grocery_login_events')
            ? DB::table('grocery_login_events')->where('business_id', $businessId)->where('result', 'failed')->count()
            : 0;
        $activeSessions = Schema::hasTable('sessions')
            ? DB::table('sessions')->whereNotNull('user_id')->count()
            : 0;
        $revokedSessions = Schema::hasTable('grocery_login_events')
            ? DB::table('grocery_login_events')->where('business_id', $businessId)->where('result', 'revoked')->count()
            : 0;
        $pendingInvitations = Schema::hasTable('grocery_employee_invitations')
            ? DB::table('grocery_employee_invitations')->where('business_id', $businessId)->where('status', 'pending')->count()
            : 0;

        return [
            'kpis' => [
                'successful_logins' => $successLogins,
                'failed_attempts' => $failedLogins,
                'active_sessions' => $activeSessions,
                'revoked_sessions' => $revokedSessions,
                'security_alerts' => $failedLogins,
                'pending_invitations' => $pendingInvitations,
            ],
            'recent_logins' => $this->loginHistory($businessId, ['per_page' => 10])['rows'],
        ];
    }

    public function revokeSession(int $businessId, string $sessionId, int $actorUserId): bool
    {
        if (! Schema::hasTable('sessions')) {
            return false;
        }

        $session = DB::table('sessions')->where('id', $sessionId)->first();
        if (! $session) {
            return false;
        }

        DB::table('sessions')->where('id', $sessionId)->delete();

        if (Schema::hasTable('grocery_login_events')) {
            DB::table('grocery_login_events')->insert([
                'business_id' => $businessId,
                'user_id' => $session->user_id ?? $actorUserId,
                'identifier' => 'session:' . substr($sessionId, 0, 8),
                'result' => 'revoked',
                'ip_address' => $session->ip_address ?? null,
                'user_agent' => substr((string) ($session->user_agent ?? ''), 0, 500),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return true;
    }

    public function loginHistory(int $businessId, array $filters = []): array
    {
        if (!Schema::hasTable('grocery_login_events')) {
            return ['rows' => [], 'pagination' => ['total' => 0, 'per_page' => 10, 'current_page' => 1, 'last_page' => 1]];
        }

        $q = DB::table('grocery_login_events')->where('business_id', $businessId);
        if (!empty($filters['result'])) {
            $q->where('result', $filters['result']);
        }

        $total = (clone $q)->count();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $rows = $q->orderByDesc('id')
            ->offset(($page - 1) * $perPage)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'event_ref' => 'AUTH-' . str_pad((string) $r->id, 6, '0', STR_PAD_LEFT),
                'identifier' => $r->identifier ?? '-',
                'result' => $r->result,
                'ip_address' => $r->ip_address ?? '-',
                'user_agent' => $r->user_agent ?? '-',
                'created_at' => $r->created_at,
            ])
            ->all();

        return [
            'rows' => $rows,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function activeSessions(int $businessId = 0, string $currentSessionId = '', int $currentUserId = 0): array
    {
        if (! Schema::hasTable('sessions')) {
            return [
                'rows' => [],
                'kpis' => [
                    'active_sessions' => 0,
                    'authenticated_users' => 0,
                    'my_sessions' => 0,
                    'other_sessions' => 0,
                    'expired_sessions' => 0,
                    'revoked_sessions' => 0,
                ],
            ];
        }

        $lifetimeMinutes = (int) config('session.lifetime', 120);
        $cutoff = now()->subMinutes($lifetimeMinutes)->timestamp;

        $allRows = DB::table('sessions as s')
            ->leftJoin('users as u', 'u.id', '=', 's.user_id')
            ->whereNotNull('s.user_id')
            ->orderByDesc('s.last_activity')
            ->limit(100)
            ->get(['s.id', 's.user_id', 's.ip_address', 's.user_agent', 's.last_activity', 'u.name as user_name', 'u.email as user_email']);

        $activeRows = $allRows->filter(fn ($r) => (int) $r->last_activity >= $cutoff);
        $expiredCount = $allRows->filter(fn ($r) => (int) $r->last_activity < $cutoff)->count();

        $revokedCount = Schema::hasTable('grocery_login_events')
            ? DB::table('grocery_login_events')->where('business_id', $businessId)->where('result', 'revoked')->count()
            : 0;

        $rows = $activeRows->map(function ($r) use ($currentSessionId) {
            $ua = (string) ($r->user_agent ?? '');
            $isCurrent = $currentSessionId !== '' && $r->id === $currentSessionId;
            $publicRef = 'SES-' . strtoupper(substr(hash('sha256', (string) $r->id), 0, 10));

            return [
                'public_ref' => $publicRef,
                'user_id' => (int) $r->user_id,
                'user_name' => $r->user_name ?? 'User',
                'user_email' => $r->user_email ?? '-',
                'ip_address' => $r->ip_address ?? '-',
                'device_type' => $this->detectDevice($ua),
                'browser' => $this->detectBrowser($ua),
                'os' => $this->detectOs($ua),
                'last_activity' => date('Y-m-d H:i:s', (int) $r->last_activity),
                'is_current' => $isCurrent,
                'status' => 'valid',
                'can_revoke' => ! $isCurrent,
            ];
        })->values()->all();

        $mySessions = collect($rows)->where('user_id', $currentUserId)->count();
        $otherSessions = count($rows) - $mySessions;

        return [
            'rows' => $rows,
            'kpis' => [
                'active_sessions' => count($rows),
                'authenticated_users' => collect($rows)->pluck('user_id')->unique()->count(),
                'my_sessions' => $mySessions,
                'other_sessions' => $otherSessions,
                'expired_sessions' => $expiredCount,
                'revoked_sessions' => $revokedCount,
            ],
        ];
    }

    public function revokeSessionByRef(int $businessId, string $publicRef, string $currentSessionId, int $actorUserId): bool
    {
        if (! Schema::hasTable('sessions')) {
            return false;
        }

        $sessions = DB::table('sessions')->whereNotNull('user_id')->get(['id', 'user_id', 'ip_address', 'user_agent']);
        foreach ($sessions as $s) {
            $ref = 'SES-' . strtoupper(substr(hash('sha256', (string) $s->id), 0, 10));
            if ($ref === $publicRef) {
                if ($s->id === $currentSessionId) {
                    return false;
                }

                return $this->revokeSession($businessId, (string) $s->id, $actorUserId);
            }
        }

        return false;
    }

    public function revokeOtherSessions(int $businessId, string $currentSessionId, int $userId): int
    {
        if (! Schema::hasTable('sessions')) {
            return 0;
        }

        $others = DB::table('sessions')
            ->where('user_id', $userId)
            ->where('id', '!=', $currentSessionId)
            ->get(['id']);

        $count = 0;
        foreach ($others as $s) {
            if ($this->revokeSession($businessId, (string) $s->id, $userId)) {
                $count++;
            }
        }

        return $count;
    }

    private function detectDevice(string $ua): string
    {
        $l = strtolower($ua);
        if (str_contains($l, 'ipad') || str_contains($l, 'tablet')) {
            return 'tablet';
        }
        if (str_contains($l, 'mobile') || str_contains($l, 'android') || str_contains($l, 'iphone')) {
            return 'mobile';
        }

        return $ua !== '' ? 'desktop' : 'unknown';
    }

    private function detectBrowser(string $ua): string
    {
        if (str_contains($ua, 'Edg/')) {
            return 'Edge';
        }
        if (str_contains($ua, 'Chrome/')) {
            return 'Chrome';
        }
        if (str_contains($ua, 'Firefox/')) {
            return 'Firefox';
        }
        if (str_contains($ua, 'Safari/')) {
            return 'Safari';
        }

        return 'Unknown';
    }

    private function detectOs(string $ua): string
    {
        if (str_contains($ua, 'Windows')) {
            return 'Windows';
        }
        if (str_contains($ua, 'Mac OS')) {
            return 'macOS';
        }
        if (str_contains($ua, 'Linux')) {
            return 'Linux';
        }
        if (str_contains($ua, 'Android')) {
            return 'Android';
        }
        if (str_contains($ua, 'iPhone') || str_contains($ua, 'iPad')) {
            return 'iOS';
        }

        return 'Unknown';
    }

    public function getSettings(int $businessId): array
    {
        $row = Schema::hasTable('grocery_security_settings')
            ? DB::table('grocery_security_settings')->where('business_id', $businessId)->first()
            : null;

        return [
            'max_login_attempts' => $row->max_login_attempts ?? 5,
            'session_timeout_minutes' => $row->session_timeout_minutes ?? 120,
            'require_strong_password' => (bool) ($row->require_strong_password ?? true),
            'notify_on_new_session' => (bool) ($row->notify_on_new_session ?? false),
        ];
    }

    public function saveSettings(int $businessId, array $data): void
    {
        DB::table('grocery_security_settings')->updateOrInsert(
            ['business_id' => $businessId],
            [
                'max_login_attempts' => (int) ($data['max_login_attempts'] ?? 5),
                'session_timeout_minutes' => (int) ($data['session_timeout_minutes'] ?? 120),
                'require_strong_password' => !empty($data['require_strong_password']),
                'notify_on_new_session' => !empty($data['notify_on_new_session']),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );
    }
}
