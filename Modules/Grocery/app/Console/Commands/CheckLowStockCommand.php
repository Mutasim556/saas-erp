<?php

namespace Modules\Grocery\Console\Commands;

use Illuminate\Console\Command;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\LowStockMonitoringService;

class CheckLowStockCommand extends Command
{
    protected $signature = 'grocery:low-stock-check
                            {--business= : Target a specific business ID}
                            {--dry-run : Simulate without creating or updating alerts}';

    protected $description = 'Evaluate stock policies and update low-stock alerts';

    public function handle(LowStockMonitoringService $monitoringService): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $businessId = $this->option('business');

        $query = Business::query()->where('is_active', true);
        if ($businessId !== null) {
            $query->where('id', (int) $businessId);
        }

        $totals = ['evaluated' => 0, 'created' => 0, 'updated' => 0, 'resolved' => 0];

        $query->chunkById(50, function ($businesses) use ($monitoringService, $dryRun, &$totals) {
            foreach ($businesses as $business) {
                $res = $monitoringService->evaluateBusiness($business, $dryRun);
                foreach ($totals as $k => $v) {
                    $totals[$k] += $res[$k];
                }
            }
        });

        $mode = $dryRun ? '[DRY-RUN] ' : '';
        $this->info("{$mode}Low-stock check complete: {$totals['evaluated']} evaluated, {$totals['created']} created, {$totals['updated']} updated, {$totals['resolved']} resolved.");

        return self::SUCCESS;
    }
}
