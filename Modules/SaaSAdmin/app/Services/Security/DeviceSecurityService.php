<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class DeviceSecurityService
{
    public function ensureDefaults(): void
    {
        if (DB::table('security_device_settings')->count() === 0) {
            DB::table('security_device_settings')->insert([
                'global_mode' => 'recognition_only',
                'trust_duration_days' => 30,
                'max_devices_per_account' => 5,
                'pending_approval_ttl_minutes' => 15,
                'idle_session_timeout_minutes' => 120,
                'concurrent_session_limit' => 5,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function expireOverdueTrust(): void
    {
        DB::table('security_trusted_devices')
            ->where('trust_status', 'trusted')
            ->whereNotNull('trust_expires_at')
            ->where('trust_expires_at', '<=', now())
            ->update([
                'trust_status' => 'expired',
                'updated_at' => now(),
            ]);
    }

    public function getDashboardData(array $filters = []): array
    {
        $this->ensureDefaults();
        $this->expireOverdueTrust();

        $settings = DB::table('security_device_settings')->first();
        $search = trim((string) ($filters['search'] ?? ''));
        $statusFilter = trim((string) ($filters['status'] ?? ''));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $devices = DB::table('security_trusted_devices')
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('device_name', 'like', "%{$search}%")
                        ->orWhere('device_ref', 'like', "%{$search}%")
                        ->orWhere('account_name', 'like', "%{$search}%")
                        ->orWhere('source_ip', 'like', "%{$search}%");
                });
            })
            ->when($statusFilter !== '', fn ($q) => $q->where('trust_status', $statusFilter))
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $trustedCount = DB::table('security_trusted_devices')->where('trust_status', 'trusted')->count();
        $pendingCount = DB::table('security_trusted_devices')->whereIn('trust_status', ['pending_approval', 'pending_verification'])->count();
        $restrictedCount = DB::table('security_trusted_devices')->whereIn('trust_status', ['temporarily_restricted', 'rejected', 'revoked'])->count();
        $unrecognizedCount = DB::table('security_trusted_devices')->where('trust_status', 'unrecognized')->count();

        $sessions = [];
        $activeSessionsCount = 0;
        if (Schema::hasTable('sessions')) {
            $activeSessionsCount = DB::table('sessions')->count();
            $sessions = DB::table('sessions')
                ->orderByDesc('last_activity')
                ->limit(25)
                ->get(['id', 'user_id', 'ip_address', 'user_agent', 'last_activity'])
                ->map(fn ($s) => [
                    'session_ref' => 'SES-' . strtoupper(substr(hash('sha256', (string) $s->id), 0, 8)),
                    'raw_id_hash' => hash('sha256', (string) $s->id),
                    'user_id' => $s->user_id,
                    'ip_address' => $s->ip_address,
                    'user_agent' => Str::limit((string) $s->user_agent, 60),
                    'last_activity' => date('Y-m-d H:i:s', (int) $s->last_activity),
                ])
                ->all();
        }

        $terminals = DB::table('security_pos_terminals')->orderByDesc('id')->get()->all();
        $businessPolicies = DB::table('security_business_device_policies as p')
            ->leftJoin('businesses as b', 'b.id', '=', 'p.business_id')
            ->select(['p.*', 'b.name as business_name'])
            ->orderByDesc('p.id')
            ->get()
            ->all();

        $browserDist = DB::table('security_trusted_devices')
            ->selectRaw("coalesce(browser_family, 'Unknown') as name, count(*) as count")
            ->groupBy('browser_family')
            ->orderByDesc('count')
            ->limit(6)
            ->get()
            ->map(fn ($r) => ['name' => $r->name, 'count' => (int) $r->count])
            ->all();

        return [
            'settings' => $settings,
            'kpis' => [
                'trusted_devices' => $trustedCount,
                'active_sessions' => $activeSessionsCount,
                'pending_approvals' => $pendingCount,
                'restricted_devices' => $restrictedCount,
                'unrecognized_devices' => $unrecognizedCount,
                'device_incidents' => 0,
            ],
            'devices' => $devices,
            'sessions' => $sessions,
            'terminals' => $terminals,
            'businessPolicies' => $businessPolicies,
            'businesses' => DB::table('businesses')->orderBy('name')->get(['id', 'name'])->all(),
            'analytics' => [
                'trustDistribution' => [
                    ['name' => 'Trusted', 'value' => $trustedCount, 'color' => '#10B981'],
                    ['name' => 'Pending', 'value' => $pendingCount, 'color' => '#F59E0B'],
                    ['name' => 'Restricted/Revoked', 'value' => $restrictedCount, 'color' => '#F43F5E'],
                    ['name' => 'Unrecognized', 'value' => $unrecognizedCount, 'color' => '#8B5CF6'],
                ],
                'browserDistribution' => $browserDist,
            ],
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
                'per_page' => $perPage,
            ],
        ];
    }

    public function approveDevice(int $id): void
    {
        $settings = DB::table('security_device_settings')->first();
        $days = (int) ($settings->trust_duration_days ?? 30);

        DB::table('security_trusted_devices')->where('id', $id)->update([
            'trust_status' => 'trusted',
            'token_hash' => hash('sha256', Str::random(40)),
            'trust_expires_at' => now()->addDays($days),
            'last_verified_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function rejectDevice(int $id, int $adminId, string $reason): void
    {
        DB::table('security_trusted_devices')->where('id', $id)->update([
            'trust_status' => 'rejected',
            'token_hash' => null,
            'revoked_at' => now(),
            'revoked_by' => $adminId,
            'revoke_reason' => $reason,
            'updated_at' => now(),
        ]);
    }

    public function revokeDevice(int $id, int $adminId, string $reason): void
    {
        DB::table('security_trusted_devices')->where('id', $id)->update([
            'trust_status' => 'revoked',
            'token_hash' => null,
            'revoked_at' => now(),
            'revoked_by' => $adminId,
            'revoke_reason' => $reason,
            'updated_at' => now(),
        ]);
    }

    public function revokeSessionByHash(string $rawIdHash): void
    {
        if (! Schema::hasTable('sessions')) {
            return;
        }
        $rows = DB::table('sessions')->get(['id']);
        foreach ($rows as $r) {
            if (hash_equals(hash('sha256', (string) $r->id), $rawIdHash)) {
                DB::table('sessions')->where('id', $r->id)->delete();
                break;
            }
        }
    }

    public function registerTerminal(array $data, int $adminId): void
    {
        $settings = DB::table('security_device_settings')->first();
        $days = (int) ($settings->trust_duration_days ?? 30);

        DB::table('security_pos_terminals')->insert([
            'terminal_ref' => 'TRM-' . strtoupper(Str::random(6)),
            'terminal_name' => $data['terminal_name'],
            'business_id' => $data['business_id'] ?? null,
            'category' => $data['category'] ?? 'desktop_pos',
            'approval_status' => 'approved',
            'trust_expires_at' => now()->addDays($days),
            'created_by' => $adminId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function saveBusinessPolicy(array $data): void
    {
        DB::table('security_business_device_policies')->updateOrInsert(
            ['business_id' => (int) $data['business_id']],
            [
                'policy_mode' => $data['policy_mode'],
                'max_devices' => (int) ($data['max_devices'] ?? 5),
                'trust_duration_days' => (int) ($data['trust_duration_days'] ?? 30),
                'concurrent_sessions' => (int) ($data['concurrent_sessions'] ?? 3),
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );
    }

    public function updateSettings(array $data): void
    {
        $this->ensureDefaults();
        DB::table('security_device_settings')->update([
            'global_mode' => $data['global_mode'],
            'trust_duration_days' => (int) ($data['trust_duration_days'] ?? 30),
            'max_devices_per_account' => (int) ($data['max_devices_per_account'] ?? 5),
            'pending_approval_ttl_minutes' => (int) ($data['pending_approval_ttl_minutes'] ?? 15),
            'idle_session_timeout_minutes' => (int) ($data['idle_session_timeout_minutes'] ?? 120),
            'concurrent_session_limit' => (int) ($data['concurrent_session_limit'] ?? 5),
            'updated_at' => now(),
        ]);
    }

    public function simulatePolicy(array $input): array
    {
        $this->ensureDefaults();
        $settings = DB::table('security_device_settings')->first();
        $mode = $settings->global_mode ?? 'recognition_only';
        $trustState = (string) ($input['trust_status'] ?? 'unrecognized');
        $accountType = (string) ($input['account_type'] ?? 'user');

        if ($trustState === 'revoked' || $trustState === 'rejected') {
            return [
                'decision' => 'Access Denied — Revoked/Rejected Device',
                'required_verification' => 'Re-enrollment required',
                'explanation' => "Synthetic simulation: {$accountType} device is {$trustState}. Trust credential is invalid.",
            ];
        }

        if ($trustState === 'trusted') {
            return [
                'decision' => 'Permitted (Standard Auth + MFA)',
                'required_verification' => 'None beyond password/MFA',
                'explanation' => "Synthetic simulation: {$accountType} device is trusted under {$mode} policy.",
            ];
        }

        $decision = match ($mode) {
            'admin_approval_required', 'approved_only' => 'Pending Administrator Approval',
            'additional_verification' => 'Additional Verification Required',
            default => 'Allowed (Recognition Only)',
        };

        return [
            'decision' => $decision,
            'required_verification' => $mode === 'recognition_only' ? 'None' : 'Additional check / approval',
            'explanation' => "Synthetic simulation: Unrecognized {$accountType} device evaluated against global mode '{$mode}'.",
        ];
    }
}
