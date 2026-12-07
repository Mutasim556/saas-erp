<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SecurityRetentionService
{
    public function previewCleanup(int $retentionDays = 90): array
    {
        if (! Schema::hasTable('platform_security_incidents')) {
            return ['eligible_count' => 0, 'held_count' => 0];
        }

        $cutoff = now()->subDays($retentionDays);

        $eligible = DB::table('platform_security_incidents')
            ->where('last_observed_at', '<', $cutoff)
            ->where('investigation_hold', false)
            ->where('severity', '!=', 'critical')
            ->count();

        $held = DB::table('platform_security_incidents')
            ->where(function ($q) {
                $q->where('investigation_hold', true)->orWhere('severity', 'critical');
            })
            ->count();

        return [
            'eligible_count' => $eligible,
            'held_count' => $held,
            'cutoff_date' => $cutoff->toIso8601String(),
        ];
    }

    public function runCleanup(int $retentionDays = 90): int
    {
        if (! Schema::hasTable('platform_security_incidents')) {
            return 0;
        }

        $cutoff = now()->subDays($retentionDays);
        $deleted = 0;

        do {
            $ids = DB::table('platform_security_incidents')
                ->where('last_observed_at', '<', $cutoff)
                ->where('investigation_hold', false)
                ->where('severity', '!=', 'critical')
                ->limit(200)
                ->pluck('id');

            if ($ids->isEmpty()) {
                break;
            }

            $deleted += DB::table('platform_security_incidents')->whereIn('id', $ids)->delete();
        } while ($ids->count() === 200);

        return $deleted;
    }
}
