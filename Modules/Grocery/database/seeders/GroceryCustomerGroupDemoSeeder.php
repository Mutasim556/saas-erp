<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Services\CustomerGroupService;

class GroceryCustomerGroupDemoSeeder extends Seeder
{
    public function run(?int $businessId = null, bool $dryRun = false): array
    {
        $business = $businessId
            ? Business::query()->findOrFail($businessId)
            : Business::query()->firstOrFail();

        $actorId = (int) ($business->owner_id ?: $business->created_by);
        $service = app(CustomerGroupService::class);

        if ($dryRun) {
            return [
                'business_id' => $business->id,
                'existing_groups' => CustomerGroup::query()->where('business_id', $business->id)->count(),
                'dry_run' => true,
            ];
        }

        $service->seedTemplates($business->id, $actorId);

        $groupsBySlug = CustomerGroup::query()
            ->where('business_id', $business->id)
            ->get()
            ->keyBy('slug');

        $customers = Customer::query()
            ->where('business_id', $business->id)
            ->where('is_walk_in', false)
            ->whereNull('customer_group_id')
            ->orderBy('id')
            ->get();

        $assigned = 0;
        foreach ($customers as $idx => $customer) {
            $slug = match (true) {
                $customer->customer_type === 'corporate' => 'corporate-customers',
                $customer->customer_type === 'wholesale' && $idx % 5 === 0 => 'restaurant-customers',
                $customer->customer_type === 'wholesale' => 'wholesale-customers',
                $idx % 15 === 0 => 'vip-customers',
                $idx % 3 === 0 => 'regular-customers',
                default => 'retail-customers',
            };

            $group = $groupsBySlug->get($slug) ?? $groupsBySlug->first();
            if ($group) {
                $service->assignCustomer($customer, $group, $actorId, 'G047 demo distribution');
                $assigned++;
            }
        }

        return [
            'business_id' => $business->id,
            'groups_count' => $groupsBySlug->count(),
            'assigned_customers' => $assigned,
            'dry_run' => false,
        ];
    }
}
