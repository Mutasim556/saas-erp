<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Services\BangladeshSubcategoryTemplates;

class GrocerySubcategorySeeder extends Seeder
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

        BangladeshSubcategoryTemplates::importForBusiness(
            $owner,
            $business,
            app(CreateCategoryAction::class),
        );
    }
}
