<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\PricingPolicy;

class GroceryPricingPolicyDemoSeeder extends Seeder
{
    public function seedForBusiness(int $businessId, ?int $userId = null): array
    {
        $policies = [
            ['name' => 'Standard Retail (20% Markup)', 'pricing_method' => 'markup_percentage', 'markup_percentage' => '20.0000', 'rounding_method' => 'nearest_taka'],
            ['name' => 'Standard Wholesale (10% Markup)', 'pricing_method' => 'markup_percentage', 'markup_percentage' => '10.0000', 'rounding_method' => 'nearest_taka'],
            ['name' => 'Low Margin Grocery (8% Markup)', 'pricing_method' => 'markup_percentage', 'markup_percentage' => '8.0000', 'rounding_method' => 'nearest_paisa'],
            ['name' => 'Premium Retail (25% Target Margin)', 'pricing_method' => 'target_margin', 'margin_percentage' => '25.0000', 'rounding_method' => 'ceil_5'],
            ['name' => 'Fixed Profit (10 BDT)', 'pricing_method' => 'fixed_profit', 'fixed_profit_amount' => '10.0000', 'rounding_method' => 'nearest_taka'],
            ['name' => 'Manual Pricing', 'pricing_method' => 'manual', 'rounding_method' => 'none'],
        ];

        $created = 0;
        $existing = 0;

        foreach ($policies as $p) {
            $exists = PricingPolicy::query()
                ->forBusiness($businessId)
                ->where('name', $p['name'])
                ->exists();

            if ($exists) {
                $existing++;

                continue;
            }

            PricingPolicy::create([
                'business_id' => $businessId,
                'name' => $p['name'],
                'pricing_method' => $p['pricing_method'],
                'cost_basis' => 'weighted_average',
                'markup_percentage' => $p['markup_percentage'] ?? null,
                'margin_percentage' => $p['margin_percentage'] ?? null,
                'fixed_profit_amount' => $p['fixed_profit_amount'] ?? null,
                'rounding_method' => $p['rounding_method'],
                'update_mode' => 'manual_approval',
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);
            $created++;
        }

        return ['created' => $created, 'existing' => $existing];
    }
}
