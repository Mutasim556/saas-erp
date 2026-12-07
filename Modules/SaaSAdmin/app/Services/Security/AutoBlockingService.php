<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AutoBlockingService
{
    public function ensureDefaults(): void
    {
        if (DB::table('security_auto_blocking_settings')->count() === 0) {
            DB::table('security_auto_blocking_settings')->insert([
                'operating_mode' => 'monitor_only',
                'default_window_minutes' => 5,
                'default_duration_minutes' => 30,
                'max_duration_minutes' => 1440,
                'escalation_enabled' => true,
                'localhost_monitor_only' => true,
                'cloudflare_sync_enabled' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        if (DB::table('security_blocking_rules')->count() === 0) {
            $defaults = [
                [
                    'name' => 'Sensitive Environment File Attempts',
                    'description' => '3 qualifying .env or secret file probes within 5 minutes.',
                    'priority' => 1,
                    'is_enabled' => false,
                    'event_category' => 'sensitive_file_probe',
                    'min_severity' => 'high',
                    'scope' => 'platform',
                    'attempt_threshold' => 3,
                    'window_minutes' => 5,
                    'initial_duration_minutes' => 30,
                    'max_duration_minutes' => 1440,
                    'escalation_profile' => 'standard',
                    'is_default_template' => true,
                ],
                [
                    'name' => 'Protected Repository & Backup Probes',
                    'description' => '3 qualifying .git or backup archive probes within 5 minutes.',
                    'priority' => 2,
                    'is_enabled' => false,
                    'event_category' => 'repository_probe',
                    'min_severity' => 'high',
                    'scope' => 'platform',
                    'attempt_threshold' => 3,
                    'window_minutes' => 5,
                    'initial_duration_minutes' => 60,
                    'max_duration_minutes' => 1440,
                    'escalation_profile' => 'standard',
                    'is_default_template' => true,
                ],
                [
                    'name' => 'Directory Traversal Detections',
                    'description' => '3 high-confidence path traversal detections within 5 minutes.',
                    'priority' => 3,
                    'is_enabled' => false,
                    'event_category' => 'directory_traversal',
                    'min_severity' => 'high',
                    'scope' => 'platform',
                    'attempt_threshold' => 3,
                    'window_minutes' => 5,
                    'initial_duration_minutes' => 60,
                    'max_duration_minutes' => 1440,
                    'escalation_profile' => 'standard',
                    'is_default_template' => true,
                ],
                [
                    'name' => 'Repeated Authentication Failures',
                    'description' => '10 qualifying login failures within 10 minutes.',
                    'priority' => 4,
                    'is_enabled' => false,
                    'event_category' => 'auth_failure',
                    'min_severity' => 'medium',
                    'scope' => 'auth',
                    'attempt_threshold' => 10,
                    'window_minutes' => 10,
                    'initial_duration_minutes' => 15,
                    'max_duration_minutes' => 720,
                    'escalation_profile' => 'standard',
                    'is_default_template' => true,
                ],
            ];

            foreach ($defaults as $row) {
                $row['created_at'] = now();
                $row['updated_at'] = now();
                DB::table('security_blocking_rules')->insert($row);
            }
        }
    }

    public function expireOverdueRestrictions(): void
    {
        DB::table('security_ip_restrictions')
            ->where('status', 'active')
            ->where('is_permanent', false)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->update([
                'status' => 'expired',
                'updated_at' => now(),
            ]);
    }

    public function getDashboardData(array $filters = []): array
    {
        $this->ensureDefaults();
        $this->expireOverdueRestrictions();

        $settings = DB::table('security_auto_blocking_settings')->first();
        $rules = DB::table('security_blocking_rules')->orderBy('priority')->orderBy('id')->get()->all();

        $search = trim((string) ($filters['search'] ?? ''));
        $statusFilter = trim((string) ($filters['status'] ?? ''));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $restrictions = DB::table('security_ip_restrictions')
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('ip_or_cidr', 'like', "%{$search}%")
                        ->orWhere('restriction_ref', 'like', "%{$search}%")
                        ->orWhere('reason', 'like', "%{$search}%");
                });
            })
            ->when($statusFilter !== '', fn ($q) => $q->where('status', $statusFilter))
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $whitelist = DB::table('security_ip_whitelist')->orderByDesc('id')->get()->all();

        $activeCount = DB::table('security_ip_restrictions')->where('status', 'active')->count();
        $autoCount = DB::table('security_ip_restrictions')->where('restriction_source', 'automatic')->count();
        $manualCount = DB::table('security_ip_restrictions')->where('restriction_source', 'manual')->count();
        $expiringSoon = DB::table('security_ip_restrictions')
            ->where('status', 'active')
            ->where('is_permanent', false)
            ->whereBetween('expires_at', [now(), now()->addMinutes(30)])
            ->count();
        $expiredCount = DB::table('security_ip_restrictions')->where('status', 'expired')->count();
        $enabledRules = DB::table('security_blocking_rules')->where('is_enabled', true)->count();

        $statusDist = [
            ['name' => 'Active', 'value' => $activeCount, 'color' => '#F43F5E'],
            ['name' => 'Expired', 'value' => $expiredCount, 'color' => '#10B981'],
            ['name' => 'Released', 'value' => DB::table('security_ip_restrictions')->where('status', 'released')->count(), 'color' => '#38BDF8'],
        ];

        return [
            'settings' => $settings,
            'kpis' => [
                'active_restrictions' => $activeCount,
                'automatic_restrictions' => $autoCount,
                'manual_restrictions' => $manualCount,
                'expiring_soon' => $expiringSoon,
                'expired_restrictions' => $expiredCount,
                'enabled_rules' => $enabledRules,
            ],
            'rules' => $rules,
            'restrictions' => $restrictions,
            'whitelist' => $whitelist,
            'analytics' => [
                'statusDistribution' => $statusDist,
                'sourceComparison' => [
                    ['name' => 'Automatic', 'count' => $autoCount],
                    ['name' => 'Manual', 'count' => $manualCount],
                ],
            ],
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
                'per_page' => $perPage,
            ],
        ];
    }

    public function evaluateIncident(string $ip, string $eventCategory, string $severity = 'high', string $scope = 'platform'): array
    {
        $this->ensureDefaults();
        $this->expireOverdueRestrictions();

        $settings = DB::table('security_auto_blocking_settings')->first();
        if (! $settings || $settings->operating_mode === 'disabled' || $settings->operating_mode === 'manual_only') {
            return ['decision' => 'Disabled', 'restricted' => false];
        }

        // Whitelist check
        $whitelisted = DB::table('security_ip_whitelist')
            ->where('ip_or_cidr', $ip)
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->exists();

        if ($whitelisted) {
            return ['decision' => 'Exception Applied', 'restricted' => false];
        }

        $rule = DB::table('security_blocking_rules')
            ->where('is_enabled', true)
            ->where('event_category', $eventCategory)
            ->orderBy('priority')
            ->first();

        if (! $rule) {
            return ['decision' => 'No Matching Rule', 'restricted' => false];
        }

        $cacheKey = 'sec009:cnt:' . md5("{$ip}:{$rule->id}");
        $ttlSeconds = max(60, (int) $rule->window_minutes * 60);
        if (! Cache::has($cacheKey)) {
            Cache::put($cacheKey, 1, $ttlSeconds);
            $attempts = 1;
        } else {
            $attempts = (int) Cache::increment($cacheKey);
        }

        if ($attempts < (int) $rule->attempt_threshold) {
            return ['decision' => 'Threshold Not Reached', 'restricted' => false, 'attempts' => $attempts];
        }

        $isLoopback = in_array($ip, ['127.0.0.1', '::1'], true);
        if ($settings->operating_mode === 'monitor_only' || ($isLoopback && $settings->localhost_monitor_only)) {
            return ['decision' => 'Would Restrict (Monitor Only)', 'restricted' => false, 'attempts' => $attempts, 'rule' => $rule->name];
        }

        // Prevent duplicate active restriction
        $existingActive = DB::table('security_ip_restrictions')
            ->where('ip_or_cidr', $ip)
            ->where('status', 'active')
            ->first();

        if ($existingActive) {
            return ['decision' => 'Already Restricted', 'restricted' => true, 'restriction_ref' => $existingActive->restriction_ref];
        }

        $priorCount = DB::table('security_ip_restrictions')
            ->where('ip_or_cidr', $ip)
            ->where('created_at', '>=', now()->subDays(7))
            ->count();

        $escalationLevel = min(4, $priorCount + 1);
        $durationMinutes = match ($escalationLevel) {
            1 => (int) $rule->initial_duration_minutes,
            2 => min((int) $rule->max_duration_minutes, 120),
            3 => min((int) $rule->max_duration_minutes, 720),
            default => min((int) $rule->max_duration_minutes, 1440),
        };

        $ref = 'RST-' . strtoupper(Str::random(6));
        DB::table('security_ip_restrictions')->insert([
            'restriction_ref' => $ref,
            'ip_or_cidr' => $ip,
            'restriction_source' => 'automatic',
            'rule_id' => $rule->id,
            'rule_name' => $rule->name,
            'reason' => "Triggered {$rule->name} ({$attempts} attempts in {$rule->window_minutes}m)",
            'scope' => $scope,
            'escalation_level' => $escalationLevel,
            'attempt_count' => $attempts,
            'status' => 'active',
            'is_permanent' => false,
            'started_at' => now(),
            'expires_at' => now()->addMinutes($durationMinutes),
            'cf_sync_status' => $settings->cloudflare_sync_enabled ? 'pending' : 'not_configured',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ['decision' => 'Actually Restricted', 'restricted' => true, 'restriction_ref' => $ref, 'duration_minutes' => $durationMinutes];
    }

    public function simulate(array $input): array
    {
        $this->ensureDefaults();
        $ip = trim((string) ($input['ip'] ?? '203.0.113.10'));
        $category = (string) ($input['event_category'] ?? 'sensitive_file_probe');
        $attempts = (int) ($input['attempts'] ?? 3);
        $escalationLevel = max(1, min(4, (int) ($input['escalation_level'] ?? 1)));

        $whitelisted = DB::table('security_ip_whitelist')
            ->where('ip_or_cidr', $ip)
            ->where('is_active', true)
            ->exists();

        if ($whitelisted) {
            return [
                'decision' => 'Exception Applied',
                'matched_rule' => null,
                'proposed_duration_minutes' => 0,
                'explanation' => "IP {$ip} matches an active whitelist exception. Automatic restriction skipped (mandatory SEC001 file denial remains active).",
            ];
        }

        $rule = DB::table('security_blocking_rules')
            ->where('event_category', $category)
            ->orderBy('priority')
            ->first();

        if (! $rule) {
            return [
                'decision' => 'No Matching Rule',
                'matched_rule' => null,
                'proposed_duration_minutes' => 0,
                'explanation' => "No automatic blocking rule configured for category {$category}.",
            ];
        }

        if ($attempts < (int) $rule->attempt_threshold) {
            return [
                'decision' => 'Threshold Not Reached',
                'matched_rule' => $rule->name,
                'proposed_duration_minutes' => 0,
                'explanation' => "{$attempts} attempts is below threshold {$rule->attempt_threshold} within {$rule->window_minutes} minutes.",
            ];
        }

        $duration = match ($escalationLevel) {
            1 => (int) $rule->initial_duration_minutes,
            2 => min((int) $rule->max_duration_minutes, 120),
            3 => min((int) $rule->max_duration_minutes, 720),
            default => min((int) $rule->max_duration_minutes, 1440),
        };

        $settings = DB::table('security_auto_blocking_settings')->first();
        $mode = $settings->operating_mode ?? 'monitor_only';

        return [
            'decision' => $mode === 'automatic_enforcement' ? 'Would Enforce Temporary Block' : 'Would Restrict (Monitor Only)',
            'matched_rule' => $rule->name,
            'proposed_duration_minutes' => $duration,
            'explanation' => "Synthetic simulation: {$attempts} attempts for {$ip} matched '{$rule->name}' at escalation level {$escalationLevel} ({$duration} min). Operating mode: {$mode}.",
        ];
    }

    public function storeRule(array $data): void
    {
        DB::table('security_blocking_rules')->insert([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'priority' => (int) ($data['priority'] ?? 10),
            'is_enabled' => (bool) ($data['is_enabled'] ?? false),
            'event_category' => $data['event_category'],
            'min_severity' => $data['min_severity'] ?? 'high',
            'scope' => $data['scope'] ?? 'platform',
            'attempt_threshold' => (int) ($data['attempt_threshold'] ?? 3),
            'window_minutes' => (int) ($data['window_minutes'] ?? 5),
            'initial_duration_minutes' => (int) ($data['initial_duration_minutes'] ?? 30),
            'max_duration_minutes' => (int) ($data['max_duration_minutes'] ?? 1440),
            'escalation_profile' => $data['escalation_profile'] ?? 'standard',
            'is_default_template' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function toggleRule(int $id): void
    {
        $rule = DB::table('security_blocking_rules')->where('id', $id)->first();
        if ($rule) {
            DB::table('security_blocking_rules')->where('id', $id)->update([
                'is_enabled' => ! $rule->is_enabled,
                'updated_at' => now(),
            ]);
        }
    }

    public function createManualRestriction(array $data, int $adminId): void
    {
        $isPermanent = (bool) ($data['is_permanent'] ?? false);
        $duration = (int) ($data['duration_minutes'] ?? 60);

        DB::table('security_ip_restrictions')->insert([
            'restriction_ref' => 'RST-' . strtoupper(Str::random(6)),
            'ip_or_cidr' => $data['ip_or_cidr'],
            'restriction_source' => 'manual',
            'reason' => $data['reason'],
            'scope' => $data['scope'] ?? 'platform',
            'escalation_level' => 1,
            'attempt_count' => 0,
            'status' => 'active',
            'is_permanent' => $isPermanent,
            'started_at' => now(),
            'expires_at' => $isPermanent ? null : now()->addMinutes($duration),
            'cf_sync_status' => 'not_configured',
            'created_by' => $adminId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function releaseRestriction(int $id, int $adminId): void
    {
        DB::table('security_ip_restrictions')->where('id', $id)->update([
            'status' => 'released',
            'released_at' => now(),
            'released_by' => $adminId,
            'updated_at' => now(),
        ]);
    }

    public function storeWhitelist(array $data, int $adminId): void
    {
        DB::table('security_ip_whitelist')->insert([
            'name' => $data['name'],
            'ip_or_cidr' => $data['ip_or_cidr'],
            'scope' => $data['scope'] ?? 'platform',
            'reason' => $data['reason'],
            'is_active' => true,
            'created_by' => $adminId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function deleteWhitelist(int $id): void
    {
        DB::table('security_ip_whitelist')->where('id', $id)->delete();
    }

    public function updateSettings(array $data): void
    {
        $this->ensureDefaults();
        DB::table('security_auto_blocking_settings')->update([
            'operating_mode' => $data['operating_mode'],
            'default_window_minutes' => (int) ($data['default_window_minutes'] ?? 5),
            'default_duration_minutes' => (int) ($data['default_duration_minutes'] ?? 30),
            'max_duration_minutes' => (int) ($data['max_duration_minutes'] ?? 1440),
            'escalation_enabled' => (bool) ($data['escalation_enabled'] ?? true),
            'localhost_monitor_only' => (bool) ($data['localhost_monitor_only'] ?? true),
            'cloudflare_sync_enabled' => (bool) ($data['cloudflare_sync_enabled'] ?? false),
            'updated_at' => now(),
        ]);
    }
}
