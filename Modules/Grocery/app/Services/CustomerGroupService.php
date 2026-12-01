<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\CustomerGroupMembershipHistory;

class CustomerGroupService
{
    public const APPROVED_ICONS = ['users', 'user', 'building-2', 'star', 'crown', 'utensils', 'store', 'tag'];

    public const APPROVED_COLORS = ['emerald', 'indigo', 'blue', 'amber', 'rose', 'violet', 'teal', 'slate'];

    public function previewNextGroupCode(int $businessId): string
    {
        $last = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('group_code');

        return $this->formatNextCode($last);
    }

    private function generateGroupCodeLocked(int $businessId): string
    {
        $last = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('group_code');

        return $this->formatNextCode($last);
    }

    private function formatNextCode(?string $last): string
    {
        $nextNumber = 1;
        if (is_string($last) && preg_match('/CGR-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'CGR-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createGroup(int $businessId, int $actorId, array $data): CustomerGroup
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $slug = Str::slug((string) $data['name']) ?: 'group';
            $this->ensureUniqueNameAndSlug($businessId, (string) $data['name'], $slug);

            $status = $data['status'] ?? 'active';
            $isDefault = (bool) ($data['is_default'] ?? false);

            if ($isDefault && $status !== 'active') {
                throw ValidationException::withMessages([
                    'is_default' => 'An inactive or archived group cannot be the default group.',
                ]);
            }

            if ($isDefault) {
                CustomerGroup::query()->where('business_id', $businessId)->update(['is_default' => false]);
            }

            return CustomerGroup::create([
                'business_id' => $businessId,
                'group_code' => $this->generateGroupCodeLocked($businessId),
                'name' => trim((string) $data['name']),
                'name_bn' => $data['name_bn'] ?? null,
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'icon' => in_array($data['icon'] ?? '', self::APPROVED_ICONS, true) ? $data['icon'] : 'users',
                'color' => in_array($data['color'] ?? '', self::APPROVED_COLORS, true) ? $data['color'] : 'emerald',
                'pricing_preference' => $data['pricing_preference'] ?? 'inherit',
                'credit_preference' => $data['credit_preference'] ?? 'none',
                'is_default' => $isDefault,
                'display_order' => (int) ($data['display_order'] ?? 0),
                'status' => $status,
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateGroup(CustomerGroup $group, int $actorId, array $data): CustomerGroup
    {
        return DB::transaction(function () use ($group, $actorId, $data) {
            $pick = static fn (string $key, mixed $current): mixed => array_key_exists($key, $data) ? $data[$key] : $current;

            $name = trim((string) $data['name']);
            $slug = Str::slug($name) ?: $group->slug;
            $this->ensureUniqueNameAndSlug($group->business_id, $name, $slug, $group->id);

            $status = $pick('status', $group->status);
            $isDefault = array_key_exists('is_default', $data) ? (bool) $data['is_default'] : $group->is_default;

            if ($isDefault && $status !== 'active') {
                throw ValidationException::withMessages([
                    'is_default' => 'An inactive or archived group cannot be the default group.',
                ]);
            }

            if ($isDefault && ! $group->is_default) {
                CustomerGroup::query()
                    ->where('business_id', $group->business_id)
                    ->where('id', '!=', $group->id)
                    ->update(['is_default' => false]);
            }

            $group->update([
                'name' => $name,
                'name_bn' => $pick('name_bn', $group->name_bn),
                'slug' => $slug,
                'description' => $pick('description', $group->description),
                'icon' => in_array($pick('icon', $group->icon), self::APPROVED_ICONS, true)
                    ? $pick('icon', $group->icon)
                    : $group->icon,
                'color' => in_array($pick('color', $group->color), self::APPROVED_COLORS, true)
                    ? $pick('color', $group->color)
                    : $group->color,
                'pricing_preference' => $pick('pricing_preference', $group->pricing_preference),
                'credit_preference' => $pick('credit_preference', $group->credit_preference),
                'is_default' => $isDefault,
                'display_order' => (int) $pick('display_order', $group->display_order),
                'status' => $status,
                'updated_by' => $actorId,
            ]);

            return $group->fresh();
        });
    }

    public function updateStatus(CustomerGroup $group, int $actorId, string $status): CustomerGroup
    {
        if ($group->is_default && $status !== 'active') {
            throw ValidationException::withMessages([
                'status' => 'The default customer group cannot be deactivated or archived.',
            ]);
        }

        if ($status === 'archived' && $group->customers()->where('status', 'active')->exists()) {
            throw ValidationException::withMessages([
                'status' => 'Reassign active members before archiving this group.',
            ]);
        }

        $group->update([
            'status' => $status,
            'updated_by' => $actorId,
        ]);

        return $group->fresh();
    }

    public function assignCustomer(Customer $customer, ?CustomerGroup $group, int $actorId, ?string $reason = null): Customer
    {
        return DB::transaction(function () use ($customer, $group, $actorId, $reason) {
            if ($group !== null && (int) $group->business_id !== (int) $customer->business_id) {
                throw ValidationException::withMessages([
                    'customer_group_id' => 'Cannot assign a customer to a group from another business.',
                ]);
            }

            if ($group !== null && $group->status !== 'active') {
                throw ValidationException::withMessages([
                    'customer_group_id' => 'Cannot assign a customer to an inactive or archived group.',
                ]);
            }

            if ($customer->is_walk_in && $group !== null && $group->pricing_preference === 'wholesale') {
                throw ValidationException::withMessages([
                    'customer_group_id' => 'Walk-in customer must remain on retail pricing preference.',
                ]);
            }

            $lockedCustomer = Customer::query()->whereKey($customer->id)->lockForUpdate()->firstOrFail();
            $fromGroupId = $lockedCustomer->customer_group_id;
            $toGroupId = $group?->id;

            if ($fromGroupId === $toGroupId) {
                return $lockedCustomer;
            }

            $lockedCustomer->update([
                'customer_group_id' => $toGroupId,
                'updated_by' => $actorId,
            ]);

            CustomerGroupMembershipHistory::create([
                'business_id' => $lockedCustomer->business_id,
                'customer_id' => $lockedCustomer->id,
                'from_group_id' => $fromGroupId,
                'to_group_id' => $toGroupId,
                'actor_id' => $actorId,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            return $lockedCustomer->fresh();
        });
    }

    /**
     * @param  array<int, int>  $customerIds
     */
    public function bulkAssign(int $businessId, CustomerGroup $group, array $customerIds, int $actorId, ?string $reason = null): int
    {
        if ((int) $group->business_id !== $businessId) {
            throw ValidationException::withMessages([
                'customer_group_id' => 'Group does not belong to this business.',
            ]);
        }

        $customers = Customer::query()
            ->where('business_id', $businessId)
            ->whereIn('id', $customerIds)
            ->get();

        if ($customers->count() !== count(array_unique($customerIds))) {
            throw ValidationException::withMessages([
                'customer_ids' => 'One or more selected customers do not belong to this business.',
            ]);
        }

        $assigned = 0;
        foreach ($customers as $customer) {
            if ($customer->is_walk_in && $group->pricing_preference === 'wholesale') {
                continue;
            }
            $this->assignCustomer($customer, $group, $actorId, $reason ?? 'Bulk group assignment');
            $assigned++;
        }

        return $assigned;
    }

    public function seedTemplates(int $businessId, int $actorId): int
    {
        $templates = [
            ['name' => 'Retail Customers', 'name_bn' => 'খুচরা ক্রেতা', 'icon' => 'user', 'color' => 'emerald', 'pricing_preference' => 'retail', 'credit_preference' => 'none', 'is_default' => true, 'display_order' => 1],
            ['name' => 'Regular Customers', 'name_bn' => 'নিয়মিত ক্রেতা', 'icon' => 'users', 'color' => 'blue', 'pricing_preference' => 'retail', 'credit_preference' => 'none', 'is_default' => false, 'display_order' => 2],
            ['name' => 'Wholesale Customers', 'name_bn' => 'পাইকারি ক্রেতা', 'icon' => 'store', 'color' => 'indigo', 'pricing_preference' => 'wholesale', 'credit_preference' => 'recommended', 'is_default' => false, 'display_order' => 3],
            ['name' => 'VIP Customers', 'name_bn' => 'ভিআইপি ক্রেতা', 'icon' => 'crown', 'color' => 'amber', 'pricing_preference' => 'retail', 'credit_preference' => 'recommended', 'is_default' => false, 'display_order' => 4],
            ['name' => 'Corporate Customers', 'name_bn' => 'কর্পোরেট ক্রেতা', 'icon' => 'building-2', 'color' => 'violet', 'pricing_preference' => 'wholesale', 'credit_preference' => 'recommended', 'is_default' => false, 'display_order' => 5],
            ['name' => 'Restaurant Customers', 'name_bn' => 'রেস্তোরাঁ ক্রেতা', 'icon' => 'utensils', 'color' => 'rose', 'pricing_preference' => 'wholesale', 'credit_preference' => 'none', 'is_default' => false, 'display_order' => 6],
            ['name' => 'Small Retail Shops', 'name_bn' => 'ক্ষুদ্র মুদি দোকান', 'icon' => 'tag', 'color' => 'teal', 'pricing_preference' => 'wholesale', 'credit_preference' => 'none', 'is_default' => false, 'display_order' => 7],
            ['name' => 'Other Customers', 'name_bn' => 'অন্যান্য ক্রেতা', 'icon' => 'users', 'color' => 'slate', 'pricing_preference' => 'inherit', 'credit_preference' => 'none', 'is_default' => false, 'display_order' => 8],
        ];

        $created = 0;
        $hasDefault = CustomerGroup::query()->where('business_id', $businessId)->where('is_default', true)->exists();

        foreach ($templates as $tpl) {
            $slug = Str::slug($tpl['name']);
            $exists = CustomerGroup::query()
                ->where('business_id', $businessId)
                ->where('slug', $slug)
                ->exists();

            if ($exists) {
                continue;
            }

            if ($hasDefault) {
                $tpl['is_default'] = false;
            }

            $this->createGroup($businessId, $actorId, $tpl);
            if ($tpl['is_default']) {
                $hasDefault = true;
            }
            $created++;
        }

        return $created;
    }

    private function ensureUniqueNameAndSlug(int $businessId, string $name, string $slug, ?int $ignoreId = null): void
    {
        $query = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->where(function ($q) use ($name, $slug) {
                $q->whereRaw('LOWER(name) = ?', [strtolower($name)])
                    ->orWhere('slug', $slug);
            });

        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        if ($query->exists()) {
            throw ValidationException::withMessages([
                'name' => 'A customer group with this name already exists in this business.',
            ]);
        }
    }
}
