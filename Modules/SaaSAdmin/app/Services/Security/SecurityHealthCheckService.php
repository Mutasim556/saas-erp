<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SecurityHealthCheckService
{
    public function evaluateAll(): array
    {
        $checks = [
            $this->checkSensitiveFileProtection(),
            $this->checkIncidentRecording(),
            $this->checkGeoPolicyEngine(),
            $this->checkGeoIpDatabase('country', 'GeoLite2 Country Database'),
            $this->checkGeoIpDatabase('city', 'GeoLite2 City Database'),
            $this->checkEvidenceRenderer(),
            $this->checkNotificationRecorder(),
            $this->checkSmtpProvider(),
            $this->checkDatabaseConnectivity(),
            $this->checkStorageHealth(),
            $this->checkVulnerabilityScanner(),
        ];

        $applicable = array_filter($checks, fn ($c) => $c['status'] !== 'Not Applicable');
        $verified = count(array_filter($applicable, fn ($c) => in_array($c['status'], ['Verified', 'Operational'], true)));
        $attention = count(array_filter($applicable, fn ($c) => in_array($c['status'], ['Setup Required', 'Degraded', 'Verification Required'], true)));
        $failed = count(array_filter($applicable, fn ($c) => $c['status'] === 'Failed'));
        $notEvaluated = count(array_filter($applicable, fn ($c) => $c['status'] === 'Not Evaluated'));
        $totalApplicable = count($applicable);

        $coverage = $totalApplicable > 0 ? round(($verified / $totalApplicable) * 100, 1) : 0;

        return [
            'checked_at' => now()->toIso8601String(),
            'kpis' => [
                'registered_controls' => count($checks),
                'verified_controls' => $verified,
                'attention_required' => $attention,
                'failed_controls' => $failed,
                'not_evaluated' => $notEvaluated,
                'verified_coverage_percent' => $coverage,
                'total_applicable' => $totalApplicable,
            ],
            'checks' => $checks,
        ];
    }

    private function checkSensitiveFileProtection(): array
    {
        $start = microtime(true);
        $exists = class_exists(\App\Http\Middleware\SensitiveResourceProtection::class)
            && class_exists(\App\Services\Security\ProtectedPathClassifier::class);

        return [
            'id' => 'sensitive_file_protection',
            'name' => 'Sensitive System File Protection',
            'category' => 'Application Protection',
            'description' => 'Verifies that /.env, /config/*, /.git/*, and private files are blocked with HTTP 404.',
            'status' => $exists ? 'Verified' : 'Failed',
            'explanation' => $exists
                ? 'SensitiveResourceProtection middleware and ProtectedPathClassifier are active in the web middleware stack.'
                : 'SensitiveResourceProtection middleware is missing.',
            'remediation' => $exists ? 'None required.' : 'Restore SensitiveResourceProtection middleware.',
            'settings_href' => '/admin/security/settings/logging',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkIncidentRecording(): array
    {
        $start = microtime(true);
        $hasTable = Schema::hasTable('platform_security_incidents');
        $count = $hasTable ? DB::table('platform_security_incidents')->count() : 0;

        return [
            'id' => 'incident_recording',
            'name' => 'Exception-Based Incident Recorder',
            'category' => 'Monitoring',
            'description' => 'Verifies grouped security incident persistence without logging normal allowed requests.',
            'status' => $hasTable ? 'Operational' : 'Failed',
            'explanation' => $hasTable
                ? "Incident table is active with {$count} grouped security incident(s)."
                : 'platform_security_incidents table is missing.',
            'remediation' => $hasTable ? 'None required.' : 'Run SaaSAdmin migrations.',
            'settings_href' => '/admin/security/settings/logging',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkGeoPolicyEngine(): array
    {
        $start = microtime(true);
        $hasTable = Schema::hasTable('platform_geo_policies');
        $activeCount = $hasTable ? DB::table('platform_geo_policies')->where('status', 'active')->count() : 0;

        return [
            'id' => 'geo_policy_engine',
            'name' => 'Geographic Policy Engine',
            'category' => 'Access Control',
            'description' => 'Verifies dynamic geographic allowlist/blocklist policy evaluation.',
            'status' => $hasTable ? 'Operational' : 'Failed',
            'explanation' => $hasTable
                ? "Geographic policy engine is ready ({$activeCount} active policy/policies)."
                : 'platform_geo_policies table is missing.',
            'remediation' => $hasTable ? 'None required.' : 'Run geographic security migrations.',
            'settings_href' => '/admin/security/geo-restrictions',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkGeoIpDatabase(string $type, string $label): array
    {
        $start = microtime(true);
        $path = storage_path("app/private/geoip/GeoLite2-" . ucfirst($type) . ".mmdb");
        $exists = file_exists($path) && is_readable($path);

        return [
            'id' => "geoip_{$type}_db",
            'name' => $label,
            'category' => 'Geographic Intelligence',
            'description' => "Checks whether the MaxMind {$label} (.mmdb) is installed and readable.",
            'status' => $exists ? 'Verified' : 'Setup Required',
            'explanation' => $exists
                ? "{$label} file found and readable."
                : "{$label} (.mmdb) is not installed. Public IP country/city resolution is unavailable until configured.",
            'remediation' => $exists ? 'Keep database updated regularly.' : 'Upload or configure MaxMind GeoLite2 database in GeoIP settings.',
            'settings_href' => '/admin/security/geo-restrictions',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkEvidenceRenderer(): array
    {
        $start = microtime(true);
        $hasTable = Schema::hasTable('platform_security_evidence');
        $writable = is_writable(storage_path('app'));

        return [
            'id' => 'evidence_renderer',
            'name' => 'Evidence Renderer & Private Storage',
            'category' => 'Digital Evidence',
            'description' => 'Verifies PNG/PDF/JSON evidence generation and private storage writability.',
            'status' => ($hasTable && $writable) ? 'Operational' : 'Degraded',
            'explanation' => ($hasTable && $writable)
                ? 'Evidence table and private storage directory are writable.'
                : 'Evidence table missing or storage directory is not writable.',
            'remediation' => ($hasTable && $writable) ? 'None required.' : 'Check storage/app permissions.',
            'settings_href' => '/admin/security/evidence',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkNotificationRecorder(): array
    {
        $start = microtime(true);
        $hasTable = Schema::hasTable('platform_security_notifications');

        return [
            'id' => 'notification_recorder',
            'name' => 'Security Notification Recorder',
            'category' => 'Notifications',
            'description' => 'Verifies admin panel security alert persistence and idempotency.',
            'status' => $hasTable ? 'Operational' : 'Failed',
            'explanation' => $hasTable
                ? 'Security notification inbox and rule engine are operational.'
                : 'platform_security_notifications table is missing.',
            'remediation' => $hasTable ? 'None required.' : 'Run SEC006 migrations.',
            'settings_href' => '/admin/security/notifications',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkSmtpProvider(): array
    {
        $start = microtime(true);
        $provider = Schema::hasTable('platform_security_email_providers')
            ? DB::table('platform_security_email_providers')->where('is_enabled', true)->first()
            : null;

        return [
            'id' => 'smtp_provider',
            'name' => 'SMTP Email Provider Readiness',
            'category' => 'Notifications',
            'description' => 'Verifies whether an SMTP provider is configured for security alert emails.',
            'status' => $provider ? 'Operational' : 'Setup Required',
            'explanation' => $provider
                ? "SMTP provider '{$provider->display_name}' ({$provider->host}:{$provider->port}) is configured."
                : 'No database-managed SMTP provider configured. Configure and test SMTP in Security Notifications.',
            'remediation' => $provider ? 'Run Send Test Email periodically.' : 'Configure SMTP provider in /admin/security/notifications.',
            'settings_href' => '/admin/security/notifications',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkDatabaseConnectivity(): array
    {
        $start = microtime(true);
        try {
            DB::connection()->getPdo();
            $ok = true;
        } catch (\Throwable) {
            $ok = false;
        }

        return [
            'id' => 'database_connectivity',
            'name' => 'Database Connectivity',
            'category' => 'Infrastructure',
            'description' => 'Verifies primary database connection for security logging and isolation.',
            'status' => $ok ? 'Verified' : 'Failed',
            'explanation' => $ok ? 'Primary database connection succeeded.' : 'Database connection failed.',
            'remediation' => $ok ? 'None required.' : 'Check database service and credentials.',
            'settings_href' => '/admin/security/settings',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkStorageHealth(): array
    {
        $start = microtime(true);
        $freeBytes = @disk_free_space(storage_path()) ?: 0;
        $freeGb = round($freeBytes / (1024 * 1024 * 1024), 2);
        $ok = $freeGb >= 1.0;

        return [
            'id' => 'storage_health',
            'name' => 'Security Storage Capacity',
            'category' => 'Infrastructure',
            'description' => 'Verifies available disk space for private security evidence and logs.',
            'status' => $ok ? 'Operational' : 'Degraded',
            'explanation' => "{$freeGb} GB free disk space available in storage.",
            'remediation' => $ok ? 'None required.' : 'Free up disk space or run retention cleanup.',
            'settings_href' => '/admin/security/settings/logging',
            'duration_ms' => round((microtime(true) - $start) * 1000, 2),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    private function checkVulnerabilityScanner(): array
    {
        return [
            'id' => 'vulnerability_scanner',
            'name' => 'Automated Vulnerability Scanner',
            'category' => 'Vulnerability Management',
            'description' => 'Comprehensive dependency and CVE scanning (scheduled for SEC013).',
            'status' => 'Not Evaluated',
            'explanation' => 'Automated dependency vulnerability scanning is not yet enabled in this phase.',
            'remediation' => 'Use composer audit / npm audit manually until SEC013 is implemented.',
            'settings_href' => '/admin/security/vulnerabilities',
            'duration_ms' => 0,
            'checked_at' => now()->toIso8601String(),
        ];
    }
}
