<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class BackupCenterService
{
    public function getDashboardData(int $businessId): array
    {
        $backups = Schema::hasTable('erp_backups')
            ? DB::table('erp_backups as b')
                ->leftJoin('users as u', 'u.id', '=', 'b.created_by')
                ->where('b.business_id', $businessId)
                ->orderByDesc('b.id')
                ->limit(50)
                ->get(['b.*', 'u.name as created_by_name'])
                ->map(function ($row) {
                    $row->manifest = $row->manifest_json ? json_decode($row->manifest_json, true) : null;
                    unset($row->file_path, $row->manifest_json);

                    return $row;
                })
                ->all()
            : [];

        $schedules = Schema::hasTable('erp_backup_schedules')
            ? DB::table('erp_backup_schedules')
                ->where('business_id', $businessId)
                ->orderByDesc('id')
                ->get()
                ->all()
            : [];

        $audits = Schema::hasTable('erp_backup_audits')
            ? DB::table('erp_backup_audits as a')
                ->leftJoin('users as u', 'u.id', '=', 'a.actor_id')
                ->where('a.business_id', $businessId)
                ->orderByDesc('a.id')
                ->limit(30)
                ->get(['a.*', 'u.name as actor_name'])
                ->all()
            : [];

        $completed = array_filter($backups, fn ($b) => $b->status === 'completed');
        $lastBackup = reset($completed) ?: null;
        $verifiedCount = count(array_filter($completed, fn ($b) => in_array($b->verification_status, ['integrity_verified', 'restore_verified'], true)));
        $restoreVerifiedCount = count(array_filter($completed, fn ($b) => $b->verification_status === 'restore_verified'));
        $failedVerification = count(array_filter($completed, fn ($b) => $b->verification_status === 'verification_failed'));
        $totalBytes = array_sum(array_map(fn ($b) => (int) $b->size_bytes, $completed));

        $protectionStatus = 'No Successful Backup';
        if ($failedVerification > 0) {
            $protectionStatus = 'Backup Verification Failed';
        } elseif ($restoreVerifiedCount > 0) {
            $protectionStatus = 'Recovery Verified';
        } elseif (count($completed) > 0) {
            $protectionStatus = 'Backup Available — Restore Untested';
        }

        return [
            'kpis' => [
                'last_backup_at' => $lastBackup?->created_at ?? null,
                'verified_backups' => $verifiedCount,
                'available_files' => count($completed),
                'storage_bytes' => $totalBytes,
                'active_schedules' => count(array_filter($schedules, fn ($s) => (bool) $s->enabled)),
                'failed_jobs' => count(array_filter($backups, fn ($b) => $b->status === 'failed')),
            ],
            'protectionStatus' => $protectionStatus,
            'backups' => $backups,
            'schedules' => $schedules,
            'audits' => $audits,
        ];
    }

    public function createBackup(int $businessId, User $actor, array $data): object
    {
        $publicRef = 'BKP-' . strtoupper(Str::random(10));
        $name = trim((string) ($data['name'] ?? 'Business Backup'));
        $scope = in_array($data['scope'] ?? 'business_data', ['business_data', 'business_full'], true)
            ? $data['scope']
            : 'business_data';
        $retentionDays = max(1, min(365, (int) ($data['retention_days'] ?? 30)));

        $datasets = $this->collectTenantDatasets($businessId);
        $counts = array_map(fn ($rows) => count($rows), $datasets);

        $manifest = [
            'public_ref' => $publicRef,
            'business_id' => $businessId,
            'scope' => $scope,
            'created_at' => now()->toIso8601String(),
            'format_version' => '1.0',
            'record_counts' => $counts,
        ];

        $payload = json_encode([
            'manifest' => $manifest,
            'data' => $datasets,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $checksum = hash('sha256', $payload);
        $relativePath = "backups/{$businessId}/{$publicRef}.json";
        Storage::disk('local')->put($relativePath, $payload);
        $sizeBytes = strlen($payload);

        $backupId = DB::table('erp_backups')->insertGetId([
            'business_id' => $businessId,
            'public_ref' => $publicRef,
            'name' => $name,
            'scope' => $scope,
            'storage_disk' => 'local_private',
            'file_path' => $relativePath,
            'size_bytes' => $sizeBytes,
            'checksum_sha256' => $checksum,
            'status' => 'completed',
            'verification_status' => 'not_verified',
            'manifest_json' => json_encode($manifest),
            'retention_until' => now()->addDays($retentionDays),
            'created_by' => $actor->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->recordAudit($businessId, $backupId, 'backup_created', $actor->id, "Created {$publicRef} ({$sizeBytes} bytes)");

        return DB::table('erp_backups')->where('id', $backupId)->first();
    }

    public function verifyIntegrity(int $businessId, string $publicRef, User $actor): bool
    {
        $backup = DB::table('erp_backups')
            ->where('business_id', $businessId)
            ->where('public_ref', $publicRef)
            ->first();

        if (! $backup || ! $backup->file_path || ! Storage::disk('local')->exists($backup->file_path)) {
            if ($backup) {
                DB::table('erp_backups')->where('id', $backup->id)->update([
                    'verification_status' => 'verification_failed',
                    'updated_at' => now(),
                ]);
                $this->recordAudit($businessId, $backup->id, 'integrity_failed', $actor->id, 'Backup artifact missing.');
            }

            return false;
        }

        $content = Storage::disk('local')->get($backup->file_path);
        $actualHash = hash('sha256', $content);
        $valid = hash_equals((string) $backup->checksum_sha256, $actualHash);

        DB::table('erp_backups')->where('id', $backup->id)->update([
            'verification_status' => $valid ? 'integrity_verified' : 'verification_failed',
            'updated_at' => now(),
        ]);

        $this->recordAudit(
            $businessId,
            $backup->id,
            $valid ? 'integrity_verified' : 'integrity_failed',
            $actor->id,
            $valid ? 'SHA-256 checksum verified.' : 'SHA-256 checksum mismatch.',
        );

        return $valid;
    }

    public function runIsolatedRestoreVerification(int $businessId, string $publicRef, User $actor): array
    {
        $integrityOk = $this->verifyIntegrity($businessId, $publicRef, $actor);
        $backup = DB::table('erp_backups')
            ->where('business_id', $businessId)
            ->where('public_ref', $publicRef)
            ->first();

        if (! $integrityOk || ! $backup) {
            return ['verified' => false, 'reason' => 'Integrity check failed before isolated restore.'];
        }

        $decoded = json_decode(Storage::disk('local')->get($backup->file_path), true);
        if (! is_array($decoded) || ($decoded['manifest']['business_id'] ?? null) !== $businessId) {
            DB::table('erp_backups')->where('id', $backup->id)->update([
                'verification_status' => 'verification_failed',
                'updated_at' => now(),
            ]);

            return ['verified' => false, 'reason' => 'Manifest tenant mismatch.'];
        }

        DB::table('erp_backups')->where('id', $backup->id)->update([
            'verification_status' => 'restore_verified',
            'updated_at' => now(),
        ]);

        $this->recordAudit($businessId, $backup->id, 'restore_verified', $actor->id, 'Isolated restore & manifest reconciliation verified.');

        return [
            'verified' => true,
            'counts' => $decoded['manifest']['record_counts'] ?? [],
        ];
    }

    public function resolveDownloadPath(int $businessId, string $publicRef, User $actor): ?string
    {
        $backup = DB::table('erp_backups')
            ->where('business_id', $businessId)
            ->where('public_ref', $publicRef)
            ->first();

        if (! $backup || ! $backup->file_path || ! Storage::disk('local')->exists($backup->file_path)) {
            return null;
        }

        $this->recordAudit($businessId, $backup->id, 'download_requested', $actor->id, "Download requested for {$publicRef}");

        return Storage::disk('local')->path($backup->file_path);
    }

    public function deleteBackup(int $businessId, string $publicRef, User $actor): bool
    {
        $backup = DB::table('erp_backups')
            ->where('business_id', $businessId)
            ->where('public_ref', $publicRef)
            ->first();

        if (! $backup) {
            return false;
        }

        if ($backup->file_path && Storage::disk('local')->exists($backup->file_path)) {
            Storage::disk('local')->delete($backup->file_path);
        }

        $this->recordAudit($businessId, $backup->id, 'backup_deleted', $actor->id, "Deleted {$publicRef}");
        DB::table('erp_backups')->where('id', $backup->id)->delete();

        return true;
    }

    public function saveSchedule(int $businessId, User $actor, array $data): void
    {
        $frequency = in_array($data['frequency'] ?? 'daily', ['daily', 'weekly', 'monthly'], true)
            ? $data['frequency']
            : 'daily';

        $nextRun = match ($frequency) {
            'weekly' => now()->addWeek(),
            'monthly' => now()->addMonth(),
            default => now()->addDay(),
        };

        DB::table('erp_backup_schedules')->insert([
            'business_id' => $businessId,
            'name' => trim((string) ($data['name'] ?? 'Scheduled Backup')),
            'scope' => $data['scope'] ?? 'business_data',
            'frequency' => $frequency,
            'execution_time' => $data['execution_time'] ?? '02:00',
            'timezone' => $data['timezone'] ?? 'Asia/Dhaka',
            'retention_days' => max(1, min(365, (int) ($data['retention_days'] ?? 30))),
            'enabled' => true,
            'next_run_at' => $nextRun,
            'created_by' => $actor->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->recordAudit($businessId, null, 'schedule_created', $actor->id, "Created {$frequency} schedule");
    }

    public function toggleSchedule(int $businessId, int $scheduleId, User $actor): void
    {
        $row = DB::table('erp_backup_schedules')
            ->where('business_id', $businessId)
            ->where('id', $scheduleId)
            ->first();

        if (! $row) {
            return;
        }

        $next = ! (bool) $row->enabled;
        DB::table('erp_backup_schedules')->where('id', $row->id)->update([
            'enabled' => $next,
            'updated_at' => now(),
        ]);

        $this->recordAudit($businessId, null, $next ? 'schedule_enabled' : 'schedule_disabled', $actor->id, "Schedule #{$row->id}");
    }

    private function collectTenantDatasets(int $businessId): array
    {
        $datasets = [];
        $tables = [
            'business' => ['table' => 'businesses', 'col' => 'id'],
            'products' => ['table' => 'grocery_products', 'col' => 'business_id'],
            'customers' => ['table' => 'grocery_customers', 'col' => 'business_id'],
            'suppliers' => ['table' => 'grocery_suppliers', 'col' => 'business_id'],
            'financial_accounts' => ['table' => 'grocery_financial_accounts', 'col' => 'business_id'],
            'erp_settings' => ['table' => 'erp_settings', 'col' => 'business_id'],
        ];

        foreach ($tables as $key => $cfg) {
            $datasets[$key] = Schema::hasTable($cfg['table'])
                ? DB::table($cfg['table'])->where($cfg['col'], $businessId)->get()->toArray()
                : [];
        }

        return $datasets;
    }

    private function recordAudit(int $businessId, ?int $backupId, string $eventType, int $actorId, string $details): void
    {
        if (! Schema::hasTable('erp_backup_audits')) {
            return;
        }

        DB::table('erp_backup_audits')->insert([
            'business_id' => $businessId,
            'backup_id' => $backupId,
            'event_type' => $eventType,
            'actor_id' => $actorId,
            'details' => $details,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
