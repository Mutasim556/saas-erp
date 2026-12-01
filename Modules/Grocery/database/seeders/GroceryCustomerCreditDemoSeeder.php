<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Services\CustomerCreditControlService;

class GroceryCustomerCreditDemoSeeder extends Seeder
{
    public function run(?int $businessId = null, bool $dryRun = false): array
    {
        $business = $businessId
            ? Business::query()->findOrFail($businessId)
            : Business::query()->firstOrFail();

        $actorId = (int) ($business->owner_id ?: $business->created_by);
        $controlService = app(CustomerCreditControlService::class);

        $customers = Customer::query()
            ->where('business_id', $business->id)
            ->where('is_walk_in', false)
            ->orderBy('id')
            ->get();

        if ($dryRun) {
            return [
                'business_id' => $business->id,
                'eligible_customers' => $customers->count(),
                'existing_policies' => CustomerCreditPolicy::query()->where('business_id', $business->id)->count(),
                'dry_run' => true,
            ];
        }

        $created = 0;
        foreach ($customers as $idx => $customer) {
            if (CustomerCreditPolicy::query()->where('business_id', $business->id)->where('customer_id', $customer->id)->exists()) {
                continue;
            }

            if ($idx < 18) {
                $controlService->saveCustomerPolicy($customer, $actorId, [
                    'authorization_status' => 'approved',
                    'credit_limit' => $idx % 3 === 0 ? '50000' : '20000',
                    'credit_period_days' => $idx % 2 === 0 ? 30 : 15,
                    'overdue_policy' => 'block',
                    'reason' => 'G049.1 demo approved policy',
                ]);
                $created++;
            } elseif ($idx < 23) {
                $controlService->saveCustomerPolicy($customer, $actorId, [
                    'authorization_status' => 'pending_approval',
                    'credit_limit' => '15000',
                    'credit_period_days' => 15,
                    'reason' => 'G049.1 demo pending request',
                ]);
                $created++;
            } elseif ($idx < 26) {
                $controlService->suspend($customer, $actorId, 'G049.1 demo suspension');
                $created++;
            }
        }

        return [
            'business_id' => $business->id,
            'created_policies' => $created,
            'dry_run' => false,
        ];
    }
}
