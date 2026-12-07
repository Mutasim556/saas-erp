<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SecurityNotificationRuleService
{
    private const SEVERITY_RANK = [
        'informational' => 0,
        'low' => 1,
        'medium' => 2,
        'high' => 3,
        'critical' => 4,
    ];

    public function ensureDefaults(): void
    {
        if (! Schema::hasTable('platform_security_notification_rules')) {
            return;
        }

        if (DB::table('platform_security_notification_rules')->count() > 0) {
            return;
        }

        $now = now();
        DB::table('platform_security_notification_rules')->insert([
            [
                'name' => 'Critical & High Security Alerts',
                'description' => 'Immediate admin panel notification and queued email for high/critical incidents.',
                'event_category' => 'all',
                'min_severity' => 'high',
                'outcome' => 'any',
                'actor_type' => 'any',
                'min_attempt_count' => 1,
                'time_window_minutes' => 5,
                'channels' => json_encode(['admin_panel', 'realtime_toast', 'email']),
                'recipient_group' => 'Platform Owner',
                'attachment_mode' => 'link_only',
                'cooldown_minutes' => 15,
                'escalation_threshold' => 10,
                'is_enabled' => true,
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'name' => 'Sensitive File Probe Alerts',
                'description' => 'Notify administrators when protected system files (e.g. /.env, /config/*) are probed.',
                'event_category' => 'sensitive_resource',
                'min_severity' => 'medium',
                'outcome' => 'denied',
                'actor_type' => 'any',
                'min_attempt_count' => 1,
                'time_window_minutes' => 5,
                'channels' => json_encode(['admin_panel', 'realtime_toast', 'email']),
                'recipient_group' => 'Platform Owner',
                'attachment_mode' => 'link_only',
                'cooldown_minutes' => 15,
                'escalation_threshold' => 10,
                'is_enabled' => true,
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);
    }

    public function matchingRules(object $incident): array
    {
        if (! Schema::hasTable('platform_security_notification_rules')) {
            return [];
        }

        $this->ensureDefaults();

        $incidentSeverity = self::SEVERITY_RANK[strtolower((string) ($incident->severity ?? 'medium'))] ?? 2;

        return DB::table('platform_security_notification_rules')
            ->where('is_enabled', true)
            ->get()
            ->filter(function ($rule) use ($incident, $incidentSeverity) {
                if ($rule->event_category !== 'all' && $rule->event_category !== $incident->category) {
                    return false;
                }

                $minRank = self::SEVERITY_RANK[strtolower((string) $rule->min_severity)] ?? 2;
                if ($incidentSeverity < $minRank) {
                    return false;
                }

                if ($rule->outcome !== 'any' && $rule->outcome !== $incident->outcome) {
                    return false;
                }

                if ($rule->actor_type !== 'any' && $rule->actor_type !== $incident->actor_type) {
                    return false;
                }

                return (int) ($incident->attempt_count ?? 1) >= (int) $rule->min_attempt_count;
            })
            ->values()
            ->all();
    }
}
