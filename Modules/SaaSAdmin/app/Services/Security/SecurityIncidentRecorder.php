<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SecurityIncidentRecorder
{
    public function record(array $event): void
    {
        if (! Schema::hasTable('platform_security_incidents')) {
            return;
        }

        try {
            $trustedIp = substr((string) ($event['trusted_ip'] ?? '0.0.0.0'), 0, 45);
            $category = (string) ($event['category'] ?? 'security_exception');
            $targetPath = $this->sanitizePath((string) ($event['target_path'] ?? '/'));
            $outcome = (string) ($event['outcome'] ?? 'denied');
            $windowSeconds = 300; // 5-minute grouping window
            $bucket = (int) floor(time() / $windowSeconds);

            $actor = app(SecurityActorResolver::class)->resolve();
            $explanation = app(SecurityIncidentExplanationService::class)->explain(array_merge($event, [
                'target_path' => $targetPath,
                'trusted_ip' => $trustedIp,
                'outcome' => $outcome,
                'detection_source' => $event['detection_source'] ?? 'laravel_middleware',
            ]), $actor);

            $groupingKey = hash('sha256', implode('|', [
                $trustedIp,
                $actor['actor_type'],
                $actor['actor_id'] ?? 'anon',
                $category,
                $targetPath,
                $outcome,
                $bucket,
            ]));

            DB::transaction(function () use ($event, $trustedIp, $category, $targetPath, $outcome, $groupingKey, $actor, $explanation) {
                $existing = DB::table('platform_security_incidents')
                    ->where('grouping_key', $groupingKey)
                    ->lockForUpdate()
                    ->first();

                if ($existing) {
                    $newCount = (int) $existing->attempt_count + 1;
                    DB::table('platform_security_incidents')
                        ->where('id', $existing->id)
                        ->update([
                            'attempt_count' => $newCount,
                            'last_observed_at' => now(),
                            'updated_at' => now(),
                        ]);

                    $incidentId = (int) $existing->id;
                    DB::afterCommit(function () use ($incidentId, $newCount) {
                        app(SecurityNotificationDispatcher::class)->dispatchForIncident($incidentId, false, $newCount);
                    });
                } else {
                    $newId = DB::table('platform_security_incidents')->insertGetId([
                        'incident_reference' => 'INC-' . strtoupper(Str::random(8)),
                        'grouping_key' => $groupingKey,
                        'category' => $category,
                        'subtype' => $event['subtype'] ?? null,
                        'severity' => $event['severity'] ?? 'medium',
                        'detection_source' => $event['detection_source'] ?? 'laravel_middleware',
                        'actor_type' => $actor['actor_type'],
                        'actor_id' => $actor['actor_id'],
                        'actor_snapshot' => json_encode($actor['snapshot']),
                        'explanation' => json_encode($explanation),
                        'trusted_ip' => $trustedIp,
                        'address_type' => $event['address_type'] ?? 'unknown',
                        'country_code' => $event['country_code'] ?? null,
                        'target_path' => $targetPath,
                        'http_method' => substr((string) ($event['http_method'] ?? 'GET'), 0, 10),
                        'http_status' => (int) ($event['http_status'] ?? 403),
                        'policy_code' => $event['policy_code'] ?? null,
                        'outcome' => $outcome,
                        'attempt_count' => 1,
                        'first_observed_at' => now(),
                        'last_observed_at' => now(),
                        'investigation_status' => 'open',
                        'investigation_hold' => false,
                        'retention_days' => (int) ($event['retention_days'] ?? 90),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);

                    if (in_array($category, ['sensitive_resource', 'geographic_restriction'], true)) {
                        app(SecurityEvidenceService::class)->generateForIncident($newId);
                    }

                    DB::afterCommit(function () use ($newId) {
                        app(SecurityNotificationDispatcher::class)->dispatchForIncident($newId, true, 1);
                    });
                }
            });
        } catch (\Throwable) {
            // Logging failure must never disable security enforcement
        }
    }

    private function sanitizePath(string $path): string
    {
        $clean = preg_replace('/[\x00-\x1F\x7F]/', '', $path) ?? '/';

        return substr($clean, 0, 200);
    }
}
