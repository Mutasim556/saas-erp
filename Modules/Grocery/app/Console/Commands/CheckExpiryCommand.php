<?php

namespace Modules\Grocery\Console\Commands;

use Illuminate\Console\Command;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\ExpiryTrackingService;

class CheckExpiryCommand extends Command
{
    protected $signature = 'grocery:expiry-check
                            {--business= : Target a specific business ID}
                            {--dry-run : Simulate without creating notifications}';

    protected $description = 'Evaluate batch expiry statuses and generate deduplicated expiry notifications';

    public function handle(ExpiryTrackingService $expiryService): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $businessId = $this->option('business');

        $query = Business::query()->where('is_active', true);
        if ($businessId !== null) {
            $query->where('id', (int) $businessId);
        }

        $totalCreated = 0;
        $totalSkipped = 0;

        $query->chunkById(50, function ($businesses) use ($expiryService, $dryRun, &$totalCreated, &$totalSkipped) {
            foreach ($businesses as $business) {
                $result = $expiryService->generateNotificationsForBusiness($business, $dryRun);
                $totalCreated += $result['created'];
                $totalSkipped += $result['skipped'];
            }
        });

        $mode = $dryRun ? '[DRY-RUN] ' : '';
        $this->info("{$mode}Expiry check complete: {$totalCreated} notifications created, {$totalSkipped} duplicates skipped.");

        return self::SUCCESS;
    }
}
