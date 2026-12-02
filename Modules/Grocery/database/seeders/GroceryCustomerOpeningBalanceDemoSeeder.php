<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Services\CustomerAccountService;

class GroceryCustomerOpeningBalanceDemoSeeder extends Seeder
{
    public function run(?int $businessId = null, bool $dryRun = false): array
    {
        $business = $businessId
            ? Business::query()->findOrFail($businessId)
            : Business::query()->firstOrFail();

        $actorId = (int) ($business->owner_id ?: $business->created_by);
        $shopId = Shop::query()->where('business_id', $business->id)->value('id');
        $service = app(CustomerAccountService::class);

        $customers = Customer::query()
            ->where('business_id', $business->id)
            ->where('is_walk_in', false)
            ->orderBy('id')
            ->get();

        if ($dryRun) {
            return [
                'business_id' => $business->id,
                'eligible_customers' => $customers->count(),
                'existing_opening_balances' => CustomerOpeningBalance::query()->where('business_id', $business->id)->count(),
                'dry_run' => true,
            ];
        }

        $created = 0;
        foreach ($customers as $idx => $customer) {
            if (CustomerOpeningBalance::query()->where('business_id', $business->id)->where('customer_id', $customer->id)->exists()) {
                continue;
            }

            if ($idx < 20) {
                $dueDate = $idx % 3 === 0 ? '2026-11-15' : ($idx % 3 === 1 ? '2026-12-20' : null);
                $ob = $service->createDraft($business->id, $actorId, [
                    'customer_id' => $customer->id,
                    'shop_id' => $shopId,
                    'opening_type' => 'receivable',
                    'amount' => (string) (2500 + ($idx * 1000)),
                    'opening_date' => '2026-11-01',
                    'due_date' => $dueDate,
                    'source_reference' => 'Baki Khata Page '.($idx + 1),
                    'notes' => 'G048 demo opening receivable',
                ]);
                $service->postOpeningBalance($ob, $actorId);
                $created++;
            } elseif ($idx < 28) {
                $ob = $service->createDraft($business->id, $actorId, [
                    'customer_id' => $customer->id,
                    'shop_id' => $shopId,
                    'opening_type' => 'advance',
                    'amount' => (string) (1500 + (($idx - 20) * 500)),
                    'opening_date' => '2026-11-01',
                    'source_reference' => 'Advance Register #'.($idx - 19),
                    'notes' => 'G048 demo opening advance',
                ]);
                $service->postOpeningBalance($ob, $actorId);
                $created++;
            } elseif ($idx < 38) {
                $ob = $service->createDraft($business->id, $actorId, [
                    'customer_id' => $customer->id,
                    'shop_id' => $shopId,
                    'opening_type' => 'confirmed_zero',
                    'opening_date' => '2026-11-01',
                    'source_reference' => 'Zero Confirmation #'.($idx - 27),
                    'notes' => 'G048 demo confirmed zero',
                ]);
                $service->postOpeningBalance($ob, $actorId);
                $created++;
            } elseif ($idx < 43) {
                $service->createDraft($business->id, $actorId, [
                    'customer_id' => $customer->id,
                    'shop_id' => $shopId,
                    'opening_type' => 'receivable',
                    'amount' => (string) (1200 + (($idx - 38) * 400)),
                    'opening_date' => '2026-12-01',
                    'source_reference' => 'Draft Khata #'.($idx - 37),
                    'notes' => 'G048 demo editable draft',
                ]);
                $created++;
            }
        }

        return [
            'business_id' => $business->id,
            'created_opening_balances' => $created,
            'dry_run' => false,
        ];
    }
}
