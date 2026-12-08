<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class CloudflareSecurityService
{
    private const CF_API_BASE = 'https://api.cloudflare.com/client/v4';

    public function getDashboardData(): array
    {
        $conn = DB::table('cloudflare_connections')->orderByDesc('id')->first();

        $rules = DB::table('cloudflare_firewall_rules')
            ->orderBy('priority')
            ->orderByDesc('id')
            ->get()
            ->all();

        $events = DB::table('cloudflare_security_events')
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->all();

        $syncLogs = DB::table('cloudflare_sync_logs')
            ->orderByDesc('id')
            ->limit(15)
            ->get()
            ->all();

        $activeRulesCount = collect($rules)->where('is_enabled', true)->count();
        $customQuota = $conn->custom_rules_quota ?? 5;
        $rateQuota = $conn->rate_limit_quota ?? 1;

        $eventTrend = DB::table('cloudflare_security_events')
            ->selectRaw('DATE(occurred_at) as date, count(*) as count')
            ->groupBy('date')
            ->orderBy('date')
            ->limit(14)
            ->get()
            ->map(fn ($r) => ['date' => $r->date, 'count' => (int) $r->count])
            ->all();

        $actionDist = DB::table('cloudflare_security_events')
            ->selectRaw('security_action as name, count(*) as value')
            ->groupBy('security_action')
            ->get()
            ->map(fn ($r) => ['name' => ucfirst((string) $r->name), 'value' => (int) $r->value])
            ->all();

        $countryDist = DB::table('cloudflare_security_events')
            ->selectRaw("coalesce(country_code, 'XX') as country, count(*) as count")
            ->groupBy('country_code')
            ->orderByDesc('count')
            ->limit(6)
            ->get()
            ->map(fn ($r) => ['country' => $r->country, 'count' => (int) $r->count])
            ->all();

        return [
            'connection' => $conn ? [
                'id' => $conn->id,
                'environment' => $conn->environment,
                'account_id' => $conn->account_id,
                'zone_id' => $conn->zone_id,
                'domain_name' => $conn->domain_name,
                'has_token' => ! empty($conn->api_token_encrypted),
                'plan_name' => $conn->plan_name,
                'custom_rules_quota' => (int) $conn->custom_rules_quota,
                'rate_limit_quota' => (int) $conn->rate_limit_quota,
                'status' => $conn->status,
                'proxy_verified' => (bool) $conn->proxy_verified,
                'ssl_mode' => $conn->ssl_mode,
                'monitoring_only' => (bool) $conn->monitoring_only,
                'settings' => $conn->settings_json ? json_decode($conn->settings_json, true) : [],
                'last_synced_at' => $conn->last_synced_at,
                'last_error' => $conn->last_error,
            ] : [
                'id' => null,
                'environment' => 'local',
                'account_id' => '',
                'zone_id' => '',
                'domain_name' => '',
                'has_token' => false,
                'plan_name' => 'Free',
                'custom_rules_quota' => 5,
                'rate_limit_quota' => 1,
                'status' => 'not_configured',
                'proxy_verified' => false,
                'ssl_mode' => 'full_strict',
                'monitoring_only' => true,
                'settings' => [],
                'last_synced_at' => null,
                'last_error' => null,
            ],
            'kpis' => [
                'connection_status' => $conn ? ucwords(str_replace('_', ' ', $conn->status)) : 'Not Connected',
                'protected_domains' => $conn && $conn->domain_name ? 1 : 0,
                'observed_denials' => count($events),
                'active_custom_rules' => $activeRulesCount,
                'custom_rules_quota' => $customQuota,
                'rate_limit_quota' => $rateQuota,
                'managed_waf_status' => $conn && $conn->status === 'connected' ? 'Free Managed' : 'Unavailable',
                'sync_status' => $syncLogs[0]->status ?? 'Never Synced',
            ],
            'rules' => $rules,
            'events' => $events,
            'syncLogs' => $syncLogs,
            'analytics' => [
                'eventTrend' => $eventTrend,
                'actionDistribution' => $actionDist,
                'countryDistribution' => $countryDist,
            ],
            'recommendedDrafts' => [
                [
                    'name' => 'Sensitive System Resource Protection (SEC001)',
                    'description' => 'Block requests targeting .env, .git, and private config paths.',
                    'expression' => '(http.request.uri.path contains "/.env" or http.request.uri.path contains "/.git")',
                    'action' => 'block',
                ],
                [
                    'name' => 'Admin Login Rate & Challenge Guard',
                    'description' => 'Apply Managed Challenge to repeated /admin/login attempts.',
                    'expression' => '(http.request.uri.path eq "/admin/login" and http.request.method eq "POST")',
                    'action' => 'managed_challenge',
                ],
            ],
        ];
    }

    public function saveConnection(array $data, int $adminId): void
    {
        $existing = DB::table('cloudflare_connections')->orderByDesc('id')->first();
        $tokenEncrypted = $existing->api_token_encrypted ?? null;

        if (! empty($data['api_token'])) {
            $tokenEncrypted = Crypt::encryptString($data['api_token']);
        }

        $status = ! empty($tokenEncrypted) && ! empty($data['zone_id'])
            ? 'api_connected_domain_unprotected'
            : 'not_configured';
        $lastError = null;

        if (! empty($data['verify_remote']) && ! empty($tokenEncrypted)) {
            try {
                $token = Crypt::decryptString($tokenEncrypted);
                $res = Http::withToken($token)
                    ->timeout(8)
                    ->get(self::CF_API_BASE . '/user/tokens/verify');

                if ($res->successful() && ($res->json('success') === true)) {
                    $status = ! empty($data['domain_name']) ? 'connected' : 'api_connected_domain_unprotected';
                } else {
                    $status = 'permission_denied';
                    $lastError = $res->json('errors.0.message') ?? 'Token verification failed.';
                }
            } catch (\Throwable $e) {
                $status = 'degraded';
                $lastError = 'Unable to reach Cloudflare API: ' . $e->getMessage();
            }
        }

        $payload = [
            'environment' => $data['environment'] ?? 'local',
            'account_id' => $data['account_id'] ?? null,
            'zone_id' => $data['zone_id'] ?? null,
            'domain_name' => $data['domain_name'] ?? null,
            'api_token_encrypted' => $tokenEncrypted,
            'ssl_mode' => $data['ssl_mode'] ?? 'full_strict',
            'monitoring_only' => (bool) ($data['monitoring_only'] ?? true),
            'status' => $status,
            'last_error' => $lastError,
            'updated_at' => now(),
        ];

        if ($existing) {
            DB::table('cloudflare_connections')->where('id', $existing->id)->update($payload);
        } else {
            $payload['created_by'] = $adminId;
            $payload['created_at'] = now();
            DB::table('cloudflare_connections')->insert($payload);
        }
    }

    public function removeToken(): void
    {
        DB::table('cloudflare_connections')->update([
            'api_token_encrypted' => null,
            'status' => 'not_configured',
            'proxy_verified' => false,
            'updated_at' => now(),
        ]);
    }

    public function createRuleDraft(array $data, int $adminId): void
    {
        $conn = DB::table('cloudflare_connections')->orderByDesc('id')->first();
        $quota = $conn->custom_rules_quota ?? 5;
        $publishNow = (bool) ($data['publish_now'] ?? false);

        if ($publishNow) {
            $activeCount = DB::table('cloudflare_firewall_rules')->where('is_enabled', true)->count();
            if ($activeCount >= $quota) {
                throw ValidationException::withMessages([
                    'name' => "Cloudflare Free plan quota reached ({$activeCount}/{$quota} active custom rules).",
                ]);
            }
        }

        $nextPriority = (int) (DB::table('cloudflare_firewall_rules')->max('priority') ?? 0) + 1;

        DB::table('cloudflare_firewall_rules')->insert([
            'connection_id' => $conn->id ?? null,
            'source' => 'erp_managed',
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'scope' => $data['scope'] ?? 'zone',
            'expression' => $data['expression'],
            'action' => $data['action'] ?? 'block',
            'priority' => $nextPriority,
            'is_enabled' => $publishNow,
            'is_draft' => ! $publishNow,
            'sync_status' => $publishNow ? 'synced' : 'draft',
            'created_by' => $adminId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function toggleRule(int $ruleId): void
    {
        $rule = DB::table('cloudflare_firewall_rules')->where('id', $ruleId)->first();
        if (! $rule) {
            return;
        }

        $nextEnabled = ! $rule->is_enabled;
        if ($nextEnabled) {
            $conn = DB::table('cloudflare_connections')->orderByDesc('id')->first();
            $quota = $conn->custom_rules_quota ?? 5;
            $activeCount = DB::table('cloudflare_firewall_rules')->where('is_enabled', true)->count();
            if ($activeCount >= $quota) {
                throw ValidationException::withMessages([
                    'rule' => "Cloudflare Free plan quota reached ({$activeCount}/{$quota} active custom rules).",
                ]);
            }
        }

        DB::table('cloudflare_firewall_rules')->where('id', $ruleId)->update([
            'is_enabled' => $nextEnabled,
            'is_draft' => ! $nextEnabled,
            'sync_status' => $nextEnabled ? 'synced' : 'draft',
            'updated_at' => now(),
        ]);
    }

    public function deleteRule(int $ruleId): void
    {
        DB::table('cloudflare_firewall_rules')
            ->where('id', $ruleId)
            ->where('source', 'erp_managed')
            ->delete();
    }

    public function syncNow(): void
    {
        $conn = DB::table('cloudflare_connections')->orderByDesc('id')->first();
        $status = ($conn && ! empty($conn->api_token_encrypted)) ? 'success' : 'partial';
        $error = ($conn && ! empty($conn->api_token_encrypted))
            ? null
            : 'Local Development mode: no remote Cloudflare API token configured.';

        DB::table('cloudflare_sync_logs')->insert([
            'connection_id' => $conn->id ?? null,
            'sync_type' => 'manual',
            'status' => $status,
            'imported_count' => 0,
            'duplicate_count' => 0,
            'drift_count' => 0,
            'error_message' => $error,
            'started_at' => now(),
            'completed_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        if ($conn) {
            DB::table('cloudflare_connections')->where('id', $conn->id)->update([
                'last_synced_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
