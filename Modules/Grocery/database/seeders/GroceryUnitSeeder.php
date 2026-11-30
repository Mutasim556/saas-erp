<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Actions\Unit\CreateUnitAction;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Support\BangladeshUnitTemplates;

class GroceryUnitSeeder extends Seeder
{
    public function run(): void
    {
        $businesses = Business::query()->get();
        $action = app(CreateUnitAction::class);

        foreach ($businesses as $business) {
            foreach (BangladeshUnitTemplates::all() as $template) {
                $exists = Unit::withTrashed()
                    ->where('business_id', $business->id)
                    ->where('short_name', $template['short_name'])
                    ->exists();

                if (! $exists) {
                    $action->execute($business->id, $template);
                }
            }
        }
    }
}
