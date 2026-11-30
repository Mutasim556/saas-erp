<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Actions\CreateBrandAction;
use Modules\Grocery\Services\BangladeshBrandTemplates;

class GroceryBrandSeeder extends Seeder
{
    public function run(): void
    {
        $business = Business::where('name', 'Sumit Mart')->first() ?? Business::first();
        if (! $business) {
            return;
        }

        $owner = $business->owners()->first() ?? $business->creator;
        if (! $owner) {
            return;
        }

        BangladeshBrandTemplates::importForBusiness(
            $owner,
            $business,
            app(CreateBrandAction::class),
        );
    }
}
