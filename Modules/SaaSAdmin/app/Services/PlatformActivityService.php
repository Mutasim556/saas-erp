<?php

namespace Modules\SaaSAdmin\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PlatformActivityService
{
    public const SENSITIVE_KEYS = ['password', 'token', 'secret', 'cookie', 'authorization', 'api_key'];

    public function getEventMeta(string $action): array
    {
        $registry = [
            'platform_login_success' => [
                'label' => 'Successful Platform Login',
                'label_bn' => 'সফল প্ল্যাটফর্ম লগইন',
                'category' => 'authentication',
                'category_label' => 'Authentication',
                'default_result' => 'successful',
            ],
            'platform_login_failed' => [
                'label' => 'Failed Platform Login',
                'label_bn' => 'ব্যর্থ প্ল্যাটফর্ম লগইন',
                'category' => 'authentication',
                'category_label' => 'Authentication',
                'default_result' => 'failed',
            ],
            'platform_logout' => [
                'label' => 'Platform Logout',
                'label_bn' => 'প্ল্যাটফর্ম লগআউট',
                'category' => 'authentication',
                'category_label' => 'Authentication',
                'default_result' => 'successful',
            ],
            'platform_admin_created' => [
                'label' => 'Administrator Created',
                'label_bn' => 'অ্যাডমিনিস্ট্রেটর তৈরি হয়েছে',
                'category' => 'administrator_management',
                'category_label' => 'Administrator Management',
                'default_result' => 'successful',
            ],
            'platform_admin_updated' => [
                'label' => 'Administrator Updated',
                'label_bn' => 'অ্যাডমিনিস্ট্রেটর আপডেট হয়েছে',
                'category' => 'administrator_management',
                'category_label' => 'Administrator Management',
                'default_result' => 'successful',
            ],
            'platform_admin_role_changed' => [
                'label' => 'Administrator Role Changed',
                'label_bn' => 'অ্যাডমিনিস্ট্রেটর রোল পরিবর্তিত হয়েছে',
                'category' => 'administrator_management',
                'category_label' => 'Administrator Management',
                'default_result' => 'successful',
            ],
            'platform_admin_suspended' => [
                'label' => 'Administrator Suspended',
                'label_bn' => 'অ্যাডমিনিস্ট্রেটর স্থগিত হয়েছে',
                'category' => 'security',
                'category_label' => 'Security',
                'default_result' => 'successful',
            ],
            'platform_admin_reactivated' => [
                'label' => 'Administrator Reactivated',
                'label_bn' => 'অ্যাডমিনিস্ট্রেটর পুনরায় সক্রিয় হয়েছে',
                'category' => 'administrator_management',
                'category_label' => 'Administrator Management',
                'default_result' => 'successful',
            ],
            'platform_admin_session_revoked' => [
                'label' => 'Session Revoked',
                'label_bn' => 'সেশন বাতিল করা হয়েছে',
                'category' => 'security',
                'category_label' => 'Security',
                'default_result' => 'successful',
            ],
            'platform_admin_password_reset_requested' => [
                'label' => 'Password Reset Requested',
                'label_bn' => 'পাসওয়ার্ড রিসেট অনুরোধ করা হয়েছে',
                'category' => 'security',
                'category_label' => 'Security',
                'default_result' => 'successful',
            ],
            'platform_settings_updated' => [
                'label' => 'Platform Settings Updated',
                'label_bn' => 'প্ল্যাটফর্ম সেটিংস আপডেট হয়েছে',
                'category' => 'configuration',
                'category_label' => 'Configuration',
                'default_result' => 'successful',
            ],
            'business_registered' => [
                'label' => 'Business Registered',
                'label_bn' => 'ব্যবসা নিবন্ধিত হয়েছে',
                'category' => 'business_management',
                'category_label' => 'Business Management',
                'default_result' => 'successful',
            ],
            'business_suspended' => [
                'label' => 'Business Suspended',
                'label_bn' => 'ব্যবসা স্থগিত হয়েছে',
                'category' => 'business_management',
                'category_label' => 'Business Management',
                'default_result' => 'successful',
            ],
            'business_reactivated' => [
                'label' => 'Business Reactivated',
                'label_bn' => 'ব্যবসা পুনরায় সক্রিয় হয়েছে',
                'category' => 'business_management',
                'category_label' => 'Business Management',
                'default_result' => 'successful',
            ],
        ];

        if (isset($registry[$action])) {
            return $registry[$action];
        }

        if (str_starts_with($action, 'platform_settings_')) {
            return [
                'label' => 'Platform Settings Updated',
                'label_bn' => 'প্ল্যাটফর্ম সেটিংস আপডেট হয়েছে',
                'category' => 'configuration',
                'category_label' => 'Configuration',
                'default_result' => 'successful',
            ];
        }

        return [
            'label' => Str::title(str_replace('_', ' ', $action)),
            'label_bn' => Str::title(str_replace('_', ' ', $action)),
            'category' => 'administrator_management',
            'category_label' => 'Platform Operations',
            'default_result' => 'successful',
        ];
    }

    public function maskIp(?string $ip): string
    {
        if (! $ip) {
            return '—';
        }

        return preg_replace('/\.\d+$/', '.***', $ip) ?? $ip;
    }

    public function redactArray(?array $data): ?array
    {
        if ($data === null) {
            return null;
        }

        $redacted = [];
        foreach ($data as $key => $value) {
            $lower = strtolower((string) $key);
            $isSensitive = false;
            foreach (self::SENSITIVE_KEYS as $needle) {
                if (str_contains($lower, $needle)) {
                    $isSensitive = true;
                    break;
                }
            }

            if ($isSensitive) {
                $redacted[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $redacted[$key] = $this->redactArray($value);
            } else {
                $redacted[$key] = $value;
            }
        }

        return $redacted;
    }

    public function formatEventRow(object $row): array
    {
        $meta = $this->getEventMeta((string) $row->action);
        $isFailedLogin = $row->action === 'platform_login_failed';
        $rawResult = $isFailedLogin ? 'failed' : strtolower((string) ($row->result ?? $meta['default_result']));
        $result = match ($rawResult) {
            'success', 'successful' => 'successful',
            'failed', 'error' => 'failed',
            'denied', 'forbidden' => 'denied',
            'pending' => 'pending',
            default => $meta['default_result'],
        };

        return [
            'id' => $row->id,
            'reference' => 'EVT-' . str_pad((string) $row->id, 6, '0', STR_PAD_LEFT),
            'action' => $row->action,
            'label' => $meta['label'],
            'label_bn' => $meta['label_bn'],
            'category' => $meta['category'],
            'category_label' => $meta['category_label'],
            'result' => $result,
            'actor_name' => $isFailedLogin ? 'Unauthenticated Attempt' : ($row->actor_name ?? 'System'),
            'actor_email' => $isFailedLogin ? null : ($row->actor_email ?? null),
            'is_authenticated_actor' => ! $isFailedLogin && $row->admin_id !== null,
            'resource_type' => $row->resource_type,
            'resource_id' => $row->resource_id,
            'details' => $row->details,
            'reason' => $row->reason ?? null,
            'masked_ip' => $this->maskIp($row->ip_address),
            'correlation_id' => $row->correlation_id ?? null,
            'created_at' => $row->created_at,
        ];
    }

    public function getAnalytics(): array
    {
        $all = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
            ->orderByDesc('platform_audit_logs.id')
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
            ]);

        $formatted = $all->map(fn ($r) => $this->formatEventRow($r));

        $successfulLogins = $formatted->where('action', 'platform_login_success')->count();
        $failedLogins = $formatted->where('action', 'platform_login_failed')->count();
        $totalLogins = $successfulLogins + $failedLogins;

        $kpis = [
            'total_events' => $formatted->count(),
            'successful_logins' => $successfulLogins,
            'failed_logins' => $failedLogins,
            'administrative_actions' => $formatted->where('category', 'administrator_management')->count(),
            'configuration_changes' => $formatted->where('category', 'configuration')->count(),
            'security_alerts' => $formatted->where('category', 'security')->count() + $failedLogins,
        ];

        $trend = $formatted->groupBy(fn ($e) => substr((string) $e['created_at'], 0, 10))
            ->sortKeys()
            ->take(-14)
            ->map(function ($items, $date) {
                return [
                    'date' => $date,
                    'authentication' => $items->where('category', 'authentication')->count(),
                    'administrator_management' => $items->where('category', 'administrator_management')->count(),
                    'business_management' => $items->where('category', 'business_management')->count(),
                    'configuration' => $items->where('category', 'configuration')->count(),
                    'security' => $items->where('category', 'security')->count(),
                ];
            })
            ->values()
            ->all();

        $resultDist = [
            ['result' => 'successful', 'label' => 'Successful', 'count' => $formatted->where('result', 'successful')->count(), 'color' => '#10B981'],
            ['result' => 'failed', 'label' => 'Failed', 'count' => $formatted->where('result', 'failed')->count(), 'color' => '#F43F5E'],
            ['result' => 'denied', 'label' => 'Denied', 'count' => $formatted->where('result', 'denied')->count(), 'color' => '#F59E0B'],
            ['result' => 'pending', 'label' => 'Pending', 'count' => $formatted->where('result', 'pending')->count(), 'color' => '#38BDF8'],
        ];

        $categoryDist = $formatted->groupBy('category_label')
            ->map(fn ($items, $label) => [
                'category' => $items->first()['category'],
                'label' => $label,
                'count' => $items->count(),
            ])
            ->sortByDesc('count')
            ->values()
            ->all();

        $adminRanking = $formatted->where('is_authenticated_actor', true)
            ->groupBy('actor_name')
            ->map(fn ($items, $name) => [
                'name' => $name,
                'count' => $items->count(),
            ])
            ->sortByDesc('count')
            ->take(8)
            ->values()
            ->all();

        $recentSecurity = $formatted->filter(
            fn ($e) => $e['category'] === 'security' || $e['action'] === 'platform_login_failed'
        )->take(6)->values()->all();

        return [
            'kpis' => $kpis,
            'activity_trend' => $trend,
            'result_distribution' => $resultDist,
            'auth_summary' => [
                'successful_logins' => $successfulLogins,
                'failed_logins' => $failedLogins,
                'success_rate' => $totalLogins > 0 ? round(($successfulLogins / $totalLogins) * 100, 1) : null,
            ],
            'category_distribution' => $categoryDist,
            'admin_ranking' => $adminRanking,
            'recent_security' => $recentSecurity,
        ];
    }
}
