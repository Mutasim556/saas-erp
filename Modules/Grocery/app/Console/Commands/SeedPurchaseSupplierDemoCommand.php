<?php

namespace Modules\Grocery\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Modules\Business\Models\Business;
use Modules\Grocery\Database\Seeders\GroceryPurchaseSupplierDemoSeeder;

class SeedPurchaseSupplierDemoCommand extends Command
{
    protected $signature = 'grocery:seed-purchase-supplier-demo
                            {--business=sumit-mart : Target business slug}
                            {--dry-run : Preview planned changes without writing}
                            {--post : Post demonstration transactions}';

    protected $description = 'Seed Phase 04 Purchase and Supplier demonstration dataset idempotently.';

    public function handle(GroceryPurchaseSupplierDemoSeeder $seeder): int
    {
        $slug = (string) $this->option('business');
        $business = Business::query()->where('slug', $slug)->first();

        if (! $business) {
            $this->error("Business '{$slug}' not found.");
            return self::FAILURE;
        }

        $actorId = (int) ($business->owner_id ?? User::query()->value('id') ?? 1);
        $result = $seeder->runForBusiness(
            $business,
            $actorId,
            (bool) $this->option('dry-run'),
            (bool) $this->option('post')
        );

        $this->info(json_encode($result, JSON_PRETTY_PRINT));

        return self::SUCCESS;
    }
}
