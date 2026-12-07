<?php

namespace Modules\SaaSAdmin\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class SendSecurityAlertEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public int $deliveryId)
    {
    }

    public function handle(): void
    {
        if (! Schema::hasTable('platform_security_notification_deliveries')) {
            return;
        }

        $delivery = DB::table('platform_security_notification_deliveries')->where('id', $this->deliveryId)->first();
        if (! $delivery || in_array($delivery->status, ['smtp_accepted', 'canceled', 'suppressed_by_rule'], true)) {
            return;
        }

        $incident = DB::table('platform_security_incidents')->where('id', $delivery->incident_id)->first();
        if (! $incident) {
            DB::table('platform_security_notification_deliveries')->where('id', $this->deliveryId)->update([
                'status' => 'canceled',
                'last_error' => 'Incident record not found',
                'updated_at' => now(),
            ]);

            return;
        }

        DB::table('platform_security_notification_deliveries')->where('id', $this->deliveryId)->update([
            'status' => 'processing',
            'attempts' => (int) $delivery->attempts + 1,
            'updated_at' => now(),
        ]);

        try {
            $explanation = json_decode((string) ($incident->explanation ?? '{}'), true) ?: [];
            $subject = sprintf(
                '[%s SECURITY ALERT] %s — %s',
                strtoupper((string) $incident->severity),
                $explanation['title'] ?? 'Security Incident',
                $incident->incident_reference
            );

            $body = implode("\n\n", [
                $explanation['summary'] ?? "Security event on {$incident->target_path}",
                'Target: ' . $incident->target_path . ' (HTTP ' . $incident->http_status . ')',
                'Source IP: ' . $incident->trusted_ip,
                'Recommended Actions: ' . ($explanation['recommended_actions'] ?? 'Review the incident in SaaSAdmin Security Center.'),
                'Investigate: ' . url('/admin/security/evidence'),
            ]);

            Mail::raw($body, function ($message) use ($delivery, $subject) {
                $message->to($delivery->recipient_email)->subject($subject);
            });

            DB::table('platform_security_notification_deliveries')->where('id', $this->deliveryId)->update([
                'status' => 'smtp_accepted',
                'sent_at' => now(),
                'last_error' => null,
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {
            DB::table('platform_security_notification_deliveries')->where('id', $this->deliveryId)->update([
                'status' => ((int) $delivery->attempts + 1) >= $this->tries ? 'failed' : 'retry_scheduled',
                'last_error' => substr($e->getMessage(), 0, 500),
                'updated_at' => now(),
            ]);
        }
    }
}
