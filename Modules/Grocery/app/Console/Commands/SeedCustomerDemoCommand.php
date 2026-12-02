<?php

namespace Modules\Grocery\Console\Commands;

use Illuminate\Console\Command;
use Modules\Grocery\Database\Seeders\GroceryCustomerDemoSeeder;

class SeedCustomerDemoCommand extends Command
{
    protected $signature = 'grocery:seed-customer-demo {--business= : Business ID} {--dry-run : Preview without writing}';

    protected $description = 'Seed 50 fictional customers (including walk-in) for a business idempotently.';

    public function handle(GroceryCustomerDemoSeeder $seeder): int
    {
        $businessId = $this->option('business') ? (int) $this->option('business') : null;
        $dryRun = (bool) $this->option('dry-run');

        $result = $seeder->run($businessId, $dryRun);
        $this->info(json_encode($result, JSON_PRETTY_PRINT));

        return self::SUCCESS;
    }
}
