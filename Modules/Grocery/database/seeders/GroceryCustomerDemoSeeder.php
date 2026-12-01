<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Services\CustomerService;

class GroceryCustomerDemoSeeder extends Seeder
{
    public function run(?int $businessId = null, bool $dryRun = false): array
    {
        $business = $businessId
            ? Business::query()->findOrFail($businessId)
            : Business::query()->firstOrFail();

        $actorId = (int) ($business->owner_id ?: $business->created_by);
        $shops = Shop::query()->where('business_id', $business->id)->pluck('id')->all();
        $service = app(CustomerService::class);

        $existingCount = Customer::query()->where('business_id', $business->id)->count();
        if ($dryRun) {
            return [
                'business_id' => $business->id,
                'existing_customers' => $existingCount,
                'planned_customers' => 50,
                'dry_run' => true,
            ];
        }

        $service->ensureWalkInCustomer($business->id, $actorId);

        $created = 0;
        for ($i = 1; $i <= 49; $i++) {
            $isOrg = $i % 3 === 0;
            $name = $isOrg ? "Demo Organization {$i}" : "Demo Customer {$i}";
            $alreadyExists = Customer::query()
                ->where('business_id', $business->id)
                ->where('name', $name)
                ->exists();

            if ($alreadyExists) {
                continue;
            }

            $shopId = ! empty($shops) ? $shops[$i % count($shops)] : null;
            $service->createCustomer($business->id, $actorId, [
                'identity_type' => $isOrg ? 'organization' : 'individual',
                'customer_type' => $isOrg ? ($i % 6 === 0 ? 'corporate' : 'wholesale') : 'retail',
                'is_walk_in' => false,
                'name' => $name,
                'name_bn' => $isOrg ? "ডেমো প্রতিষ্ঠান {$i}" : "ডেমো ক্রেতা {$i}",
                'legal_organization_name' => $isOrg ? "Demo Organization {$i} Ltd." : null,
                'primary_contact_person' => $isOrg ? "Manager {$i}" : null,
                'primary_phone' => '0170000'.str_pad((string) $i, 4, '0', STR_PAD_LEFT),
                'email' => "demo.customer.{$i}@example.invalid",
                'registration_shop_id' => $shopId,
                'preferred_shop_id' => $shopId,
                'preferred_language' => $i % 2 === 0 ? 'bn' : 'en',
                'pricing_preference' => $isOrg ? 'wholesale' : 'retail',
                'credit_eligibility_requested' => $i % 4 === 0,
                'district' => 'Dhaka',
                'area' => $i % 2 === 0 ? 'Dhanmondi' : 'Mirpur',
                'address_line' => "Demo Road {$i}, Dhaka",
                'status' => $i % 10 === 0 ? 'inactive' : 'active',
            ]);
            $created++;
        }

        return [
            'business_id' => $business->id,
            'created' => $created,
            'total_customers' => Customer::query()->where('business_id', $business->id)->count(),
            'dry_run' => false,
        ];
    }
}
