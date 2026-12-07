<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class FileIntegrityService
{
    private const CRITICAL_PATHS = [
        '.env' => 'config',
        '.env.example' => 'config',
        'artisan' => 'entry',
        'composer.json' => 'config',
        'composer.lock' => 'config',
        'package.json' => 'config',
        'bootstrap/app.php' => 'security',
        'config/app.php' => 'config',
        'config/auth.php' => 'security',
        'config/database.php' => 'config',
        'config/session.php' => 'security',
        'config/filesystems.php' => 'config',
        'routes/web.php' => 'route',
        'public/index.php' => 'entry',
    ];

    public function ensureDefaults(): void
    {
        if (DB::table('security_fim_settings')->count() === 0) {
            DB::table('security_fim_settings')->insert([
                'operating_mode' => 'development',
                'critical_scan_interval_minutes' => 15,
                'standard_scan_interval_minutes' => 60,
                'auto_baseline_accept' => false,
                'exclusions_json' => json_encode([
                    'storage/logs/',
                    'storage/framework/cache/',
                    'storage/framework/sessions/',
                    'storage/framework/views/',
                    'node_modules/',
                    '.git/',
                ]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function getMonitoredInventory(): array
    {
        $items = [];
        foreach (self::CRITICAL_PATHS as $relPath => $category) {
            $fullPath = base_path($relPath);
            if (is_file($fullPath) && is_readable($fullPath)) {
                $items[] = [
                    'relative_path' => str_replace('\\', '/', $relPath),
                    'category' => $category,
                    'sha256' => hash_file('sha256', $fullPath),
                    'size' => filesize($fullPath) ?: 0,
                ];
            }
        }
        return $items;
    }

    public function getDashboardData(array $filters = []): array
    {
        $this->ensureDefaults();
        $settings = DB::table('security_fim_settings')->first();
        $activeBaseline = DB::table('security_fim_baselines')->where('is_active', true)->orderByDesc('id')->first();
        $baselines = DB::table('security_fim_baselines')->orderByDesc('id')->limit(10)->get()->all();
        $scans = DB::table('security_fim_scans')->orderByDesc('id')->limit(15)->get()->all();
        $latestScan = $scans[0] ?? null;

        $search = trim((string) ($filters['search'] ?? ''));
        $statusFilter = trim((string) ($filters['status'] ?? ''));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $findings = DB::table('security_fim_findings')
            ->when($search !== '', fn ($q) => $q->where('relative_path', 'like', "%{$search}%"))
            ->when($statusFilter !== '', fn ($q) => $q->where('status', $statusFilter))
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $inventory = $this->getMonitoredInventory();
        $pendingCount = DB::table('security_fim_findings')->where('status', 'pending_review')->count();

        return [
            'settings' => [
                'operating_mode' => $settings->operating_mode,
                'critical_scan_interval_minutes' => (int) $settings->critical_scan_interval_minutes,
                'standard_scan_interval_minutes' => (int) $settings->standard_scan_interval_minutes,
                'auto_baseline_accept' => (bool) $settings->auto_baseline_accept,
                'exclusions' => $settings->exclusions_json ? json_decode($settings->exclusions_json, true) : [],
            ],
            'kpis' => [
                'monitored_files' => count($inventory),
                'integrity_verified' => $latestScan ? (int) $latestScan->verified_count : 0,
                'modified_files' => $latestScan ? (int) $latestScan->modified_count : 0,
                'unexpected_files' => $latestScan ? (int) $latestScan->added_count : 0,
                'deleted_files' => $latestScan ? (int) $latestScan->deleted_count : 0,
                'pending_review' => $pendingCount,
            ],
            'activeBaseline' => $activeBaseline,
            'baselines' => $baselines,
            'scans' => $scans,
            'findings' => $findings,
            'inventory' => $inventory,
            'analytics' => [
                'integrityDistribution' => [
                    ['name' => 'Verified', 'value' => $latestScan ? (int) $latestScan->verified_count : 0, 'color' => '#10B981'],
                    ['name' => 'Modified', 'value' => $latestScan ? (int) $latestScan->modified_count : 0, 'color' => '#F59E0B'],
                    ['name' => 'Deleted', 'value' => $latestScan ? (int) $latestScan->deleted_count : 0, 'color' => '#F43F5E'],
                ],
                'scanDurations' => collect($scans)->take(8)->reverse()->values()->map(fn ($s) => [
                    'scan' => $s->scan_ref,
                    'ms' => (int) $s->duration_ms,
                ])->all(),
            ],
        ];
    }

    public function createBaseline(int $adminId, string $environment = 'local'): array
    {
        $inventory = $this->getMonitoredInventory();
        $versionRef = 'BL-' . now()->format('Ymd-His') . '-' . strtoupper(Str::random(4));
        $manifestJson = json_encode($inventory, JSON_PRETTY_PRINT);
        $manifestHash = hash('sha256', $manifestJson);
        $manifestPath = "fim-baselines/{$versionRef}.json";

        Storage::disk('local')->put($manifestPath, $manifestJson);

        DB::table('security_fim_baselines')->where('is_active', true)->update(['is_active' => false]);
        DB::table('security_fim_baselines')->insert([
            'version_ref' => $versionRef,
            'environment' => $environment,
            'file_count' => count($inventory),
            'manifest_path' => $manifestPath,
            'manifest_hash' => $manifestHash,
            'is_active' => true,
            'created_by' => $adminId,
            'published_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ['version_ref' => $versionRef, 'file_count' => count($inventory)];
    }

    public function runScan(int $adminId, string $scanType = 'quick'): array
    {
        $started = microtime(true);
        $startedAt = now();
        $baseline = DB::table('security_fim_baselines')->where('is_active', true)->orderByDesc('id')->first();

        if (! $baseline || ! Storage::disk('local')->exists($baseline->manifest_path)) {
            $this->createBaseline($adminId);
            $baseline = DB::table('security_fim_baselines')->where('is_active', true)->orderByDesc('id')->first();
        }

        $expectedList = json_decode((string) Storage::disk('local')->get($baseline->manifest_path), true) ?: [];
        $expectedMap = collect($expectedList)->keyBy('relative_path');
        $currentMap = collect($this->getMonitoredInventory())->keyBy('relative_path');

        $verified = 0;
        $modified = 0;
        $deleted = 0;

        foreach ($expectedMap as $path => $exp) {
            if (! $currentMap->has($path)) {
                $deleted++;
                $this->recordFinding($path, $exp['category'], 'deleted', 'critical', $exp['sha256'], null, $exp['size'], 0, $baseline->version_ref);
            } else {
                $cur = $currentMap->get($path);
                if ($cur['sha256'] !== $exp['sha256']) {
                    $modified++;
                    $sev = in_array($exp['category'], ['security', 'config'], true) ? 'high' : 'medium';
                    $this->recordFinding($path, $exp['category'], 'modified', $sev, $exp['sha256'], $cur['sha256'], $exp['size'], $cur['size'], $baseline->version_ref);
                } else {
                    $verified++;
                }
            }
        }

        $durationMs = (int) round((microtime(true) - $started) * 1000);
        $scanRef = 'SCN-' . strtoupper(Str::random(6));

        DB::table('security_fim_scans')->insert([
            'scan_ref' => $scanRef,
            'scan_type' => $scanType,
            'status' => 'completed',
            'files_scanned' => $expectedMap->count(),
            'verified_count' => $verified,
            'modified_count' => $modified,
            'added_count' => 0,
            'deleted_count' => $deleted,
            'duration_ms' => $durationMs,
            'triggered_by' => $adminId,
            'started_at' => $startedAt,
            'completed_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ['scan_ref' => $scanRef, 'verified' => $verified, 'modified' => $modified, 'deleted' => $deleted];
    }

    private function recordFinding(
        string $path,
        string $category,
        string $changeType,
        string $severity,
        ?string $expectedHash,
        ?string $observedHash,
        ?int $expectedSize,
        ?int $observedSize,
        string $baselineVersion,
    ): void {
        $existing = DB::table('security_fim_findings')
            ->where('relative_path', $path)
            ->where('change_type', $changeType)
            ->where('status', 'pending_review')
            ->first();

        if ($existing && $existing->observed_hash === $observedHash) {
            DB::table('security_fim_findings')->where('id', $existing->id)->update([
                'detection_count' => $existing->detection_count + 1,
                'last_detected_at' => now(),
                'updated_at' => now(),
            ]);
            return;
        }

        DB::table('security_fim_findings')->insert([
            'finding_ref' => 'FIM-' . strtoupper(Str::random(6)),
            'relative_path' => $path,
            'file_category' => $category,
            'change_type' => $changeType,
            'severity' => $severity,
            'expected_hash' => $expectedHash,
            'observed_hash' => $observedHash,
            'expected_size' => $expectedSize,
            'observed_size' => $observedSize,
            'detection_count' => 1,
            'status' => 'pending_review',
            'baseline_version' => $baselineVersion,
            'first_detected_at' => now(),
            'last_detected_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function reviewFinding(int $id, string $status, string $reason, int $adminId): void
    {
        DB::table('security_fim_findings')->where('id', $id)->update([
            'status' => $status,
            'review_reason' => $reason,
            'reviewed_by' => $adminId,
            'updated_at' => now(),
        ]);
    }

    public function updateSettings(array $data): void
    {
        $this->ensureDefaults();
        DB::table('security_fim_settings')->update([
            'operating_mode' => $data['operating_mode'],
            'critical_scan_interval_minutes' => (int) ($data['critical_scan_interval_minutes'] ?? 15),
            'standard_scan_interval_minutes' => (int) ($data['standard_scan_interval_minutes'] ?? 60),
            'auto_baseline_accept' => (bool) ($data['auto_baseline_accept'] ?? false),
            'updated_at' => now(),
        ]);
    }
}
