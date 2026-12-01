<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Shop;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PriceHistory;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\VariantPrice;

class GroceryShopPricingDemoSeeder extends Seeder
{
    public function seedForBusiness(int $businessId, ?int $userId = null, bool $dryRun = false): array
    {
        $summary = [
            'business_id' => $businessId,
            'shops_count' => 0,
            'variants_matched' => 0,
            'business_prices_created' => 0,
            'business_prices_existing' => 0,
            'shop_overrides_created' => 0,
            'pending_requests_created' => 0,
            'scheduled_prices_created' => 0,
            'missing_variants' => [],
        ];

        if (! $dryRun) {
            app(GroceryPricingPolicyDemoSeeder::class)->seedForBusiness($businessId, $userId);
        }

        $shops = Shop::query()->where('business_id', $businessId)->orderBy('id')->get();
        $summary['shops_count'] = $shops->count();

        $dataset = [
            ['name' => 'Miniket Rice', 'retail' => '80.0000', 'wholesale' => '75.0000', 'min_qty' => '25.000000'],
            ['name' => 'Nazirshail Rice', 'retail' => '90.0000', 'wholesale' => '85.0000', 'min_qty' => '25.000000'],
            ['name' => 'Chinigura Rice', 'retail' => '150.0000', 'wholesale' => '140.0000', 'min_qty' => null],
            ['name' => 'Red Lentils', 'retail' => '130.0000', 'wholesale' => '120.0000', 'min_qty' => '10.000000'],
            ['name' => 'Mung Dal', 'retail' => '160.0000', 'wholesale' => '150.0000', 'min_qty' => null],
            ['name' => 'Loose Sugar', 'retail' => '135.0000', 'wholesale' => '128.0000', 'min_qty' => '25.000000'],
            ['name' => 'Loose Atta', 'retail' => '65.0000', 'wholesale' => '60.0000', 'min_qty' => null],
            ['name' => 'Loose Maida', 'retail' => '75.0000', 'wholesale' => '70.0000', 'min_qty' => null],
            ['name' => 'Loose Soybean Oil', 'retail' => '180.0000', 'wholesale' => '170.0000', 'min_qty' => null],
            ['name' => 'Fresh Soybean Oil 1L', 'retail' => '190.0000', 'wholesale' => '182.0000', 'min_qty' => '12.000000'],
            ['name' => 'Fresh Soybean Oil 2L', 'retail' => '375.0000', 'wholesale' => '360.0000', 'min_qty' => null],
            ['name' => 'Fresh Soybean Oil 5L', 'retail' => '925.0000', 'wholesale' => '900.0000', 'min_qty' => null],
            ['name' => 'Chicken Eggs', 'retail' => '13.0000', 'wholesale' => '12.0000', 'min_qty' => '30.000000'],
            ['name' => 'Duck Eggs', 'retail' => '18.0000', 'wholesale' => '16.0000', 'min_qty' => '12.000000'],
            ['name' => 'Radhuni Turmeric Powder 100g', 'retail' => '65.0000', 'wholesale' => '60.0000', 'min_qty' => '12.000000'],
            ['name' => 'Radhuni Chilli Powder 100g', 'retail' => '85.0000', 'wholesale' => '78.0000', 'min_qty' => null],
            ['name' => 'Mineral Water 500mL', 'retail' => '20.0000', 'wholesale' => '17.0000', 'min_qty' => '24.000000'],
            ['name' => 'Mineral Water 1L', 'retail' => '30.0000', 'wholesale' => '26.0000', 'min_qty' => null],
            ['name' => 'Ispahani Tea 200g', 'retail' => '125.0000', 'wholesale' => '115.0000', 'min_qty' => null],
            ['name' => 'Detergent Powder 500g', 'retail' => '95.0000', 'wholesale' => '88.0000', 'min_qty' => '12.000000'],
        ];

        $variants = ProductVariant::query()
            ->forBusiness($businessId)
            ->get()
            ->keyBy(fn ($v) => strtolower($v->name));

        foreach ($dataset as $row) {
            $variant = $variants->get(strtolower($row['name']));
            if (! $variant) {
                $summary['missing_variants'][] = $row['name'];

                continue;
            }
            $summary['variants_matched']++;

            foreach (['retail', 'wholesale'] as $channel) {
                $exists = VariantPrice::query()
                    ->forBusiness($businessId)
                    ->where('variant_id', $variant->id)
                    ->where('pricing_channel', $channel)
                    ->whereNull('variant_unit_id')
                    ->where('status', CategoryStatus::Active->value)
                    ->exists();

                if ($exists) {
                    $summary['business_prices_existing']++;

                    continue;
                }

                if ($dryRun) {
                    $summary['business_prices_created']++;

                    continue;
                }

                $price = VariantPrice::create([
                    'business_id' => $businessId,
                    'variant_id' => $variant->id,
                    'pricing_channel' => $channel,
                    'approved_selling_price' => $row[$channel],
                    'minimum_quantity' => $channel === 'wholesale' ? $row['min_qty'] : null,
                    'effective_from' => now(),
                    'status' => CategoryStatus::Active->value,
                    'approved_by' => $userId,
                    'approved_at' => now(),
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);

                PriceHistory::create([
                    'business_id' => $businessId,
                    'variant_id' => $variant->id,
                    'pricing_channel' => $channel,
                    'previous_price' => null,
                    'new_price' => $price->approved_selling_price,
                    'pricing_method' => 'manual',
                    'effective_date' => now(),
                    'reason' => 'G022.1 development demonstration data',
                    'changed_by' => $userId,
                    'created_at' => now(),
                ]);

                $summary['business_prices_created']++;
            }
        }

        if ($shops->isNotEmpty() && ! $dryRun) {
            $shop = $shops->first();
            $miniket = $variants->get('miniket rice');
            if ($miniket) {
                $exists = ShopVariantPrice::query()
                    ->forBusiness($businessId)
                    ->forShop($shop->id)
                    ->where('variant_id', $miniket->id)
                    ->where('pricing_channel', 'retail')
                    ->where('status', CategoryStatus::Active->value)
                    ->exists();

                if (! $exists) {
                    ShopVariantPrice::create([
                        'business_id' => $businessId,
                        'shop_id' => $shop->id,
                        'variant_id' => $miniket->id,
                        'pricing_channel' => 'retail',
                        'pricing_mode' => 'manual_override',
                        'manual_price' => '85.0000',
                        'effective_from' => now(),
                        'status' => CategoryStatus::Active->value,
                        'approved_by' => $userId,
                        'approved_at' => now(),
                        'created_by' => $userId,
                        'updated_by' => $userId,
                    ]);
                    $summary['shop_overrides_created']++;
                }
            }
        }

        if (! $dryRun) {
            $miniket = $variants->get('miniket rice');
            if ($miniket && ! PriceChangeRequest::query()->forBusiness($businessId)->where('variant_id', $miniket->id)->where('status', 'pending')->exists()) {
                PriceChangeRequest::create([
                    'business_id' => $businessId,
                    'variant_id' => $miniket->id,
                    'pricing_channel' => 'retail',
                    'current_selling_price' => '80.0000',
                    'proposed_selling_price' => '84.0000',
                    'trigger_source' => 'demo_proposal',
                    'status' => 'pending',
                    'requested_by' => $userId,
                ]);
                $summary['pending_requests_created']++;
            }
        }

        return $summary;
    }
}
