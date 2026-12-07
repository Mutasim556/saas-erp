<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Modules\SaaSAdmin\Jobs\SendSecurityAlertEmailJob;

class SecurityNotificationDispatcher
{
    public function dispatchForIncident(int $incidentId, bool $isNew = true, int $attemptCount = 1): void
    {
        if (! Schema::hasTable('platform_security_notifications') || ! Schema::hasTable('platform_security_incidents')) {
            return;
        }

        $incident = DB::table('platform_security_incidents')->where('id', $incidentId)->first();
        if (! $incident) {
            return;
        }

        $rules = app(SecurityNotificationRuleService::class)->matchingRules($incident);
        if (empty($rules)) {
            return;
        }

        $explanation = json_decode((string) ($incident->explanation ?? '{}'), true) ?: [];
        $actor = json_decode((string) ($incident->actor_snapshot ?? '{}'), true) ?: [];

        $admins = Schema::hasTable('platform_admins')
            ? DB::table('platform_admins')->where('status', 'active')->get(['id', 'name', 'email'])
            : collect();

        foreach ($rules as $rule) {
            $channels = json_decode((string) ($rule->channels ?? '[]'), true) ?: ['admin_panel'];
            $isEscalation = ! $isNew && $attemptCount === (int) ($rule->escalation_threshold ?? 10);

            if (! $isNew && ! $isEscalation) {
                continue;
            }

            $phase = $isEscalation ? 'esc_' . $attemptCount : 'init';

            if (in_array('admin_panel', $channels, true)) {
                foreach ($admins as $admin) {
                    $idempotencyKey = "inc_{$incident->id}_adm_{$admin->id}_{$phase}";
                    $exists = DB::table('platform_security_notifications')->where('idempotency_key', $idempotencyKey)->exists();
                    if ($exists) {
                        continue;
                    }

                    $title = ($isEscalation ? '[ESCALATION] ' : '') . ($explanation['title'] ?? ucfirst(str_replace('_', ' ', (string) $incident->category)));
                    $summary = $explanation['summary'] ?? "Security event on {$incident->target_path} from {$incident->trusted_ip} ({$incident->outcome}).";

                    $notifId = DB::table('platform_security_notifications')->insertGetId([
                        'notification_reference' => 'NTF-' . strtoupper(Str::random(8)),
                        'incident_id' => $incident->id,
                        'incident_reference' => $incident->incident_reference,
                        'recipient_admin_id' => $admin->id,
                        'rule_id' => $rule->id,
                        'category' => $incident->category,
                        'severity' => $incident->severity,
                        'title' => Str::limit($title, 195),
                        'summary' => $summary,
                        'channel' => 'admin_panel',
                        'delivery_status' => 'delivered',
                        'payload' => json_encode([
                            'target_path' => $incident->target_path,
                            'trusted_ip' => $incident->trusted_ip,
                            'http_status' => $incident->http_status,
                            'attempt_count' => $incident->attempt_count,
                            'actor_name' => $actor['name'] ?? 'Unknown visitor',
                            'actor_authenticated' => (bool) ($actor['authenticated'] ?? false),
                        ]),
                        'idempotency_key' => $idempotencyKey,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);

                    if (in_array('email', $channels, true)) {
                        $this->queueEmailDeliveries($notifId, $incident, $rule);
                    }
                }
            }
        }
    }

    private function queueEmailDeliveries(int $notificationId, object $incident, object $rule): void
    {
        if (! Schema::hasTable('platform_security_notification_recipients') || ! Schema::hasTable('platform_security_notification_deliveries')) {
            return;
        }

        $recipients = DB::table('platform_security_notification_recipients')
            ->where('is_enabled', true)
            ->where('is_verified', true)
            ->where('group_name', $rule->recipient_group)
            ->get();

        foreach ($recipients as $recipient) {
            $deliveryId = DB::table('platform_security_notification_deliveries')->insertGetId([
                'notification_id' => $notificationId,
                'incident_id' => $incident->id,
                'recipient_email' => $recipient->email,
                'channel' => 'email',
                'template_key' => 'security_alert_default',
                'template_version' => 1,
                'status' => 'queued',
                'attempts' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            SendSecurityAlertEmailJob::dispatch($deliveryId)->afterCommit();
        }
    }
}
