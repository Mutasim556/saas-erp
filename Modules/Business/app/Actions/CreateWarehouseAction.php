<?php

namespace Modules\Business\Actions;

use App\Models\User;
use App\Support\PhoneNormalizer;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class CreateWarehouseAction
{
    /**
     * Atomically create a shop-linked or independent warehouse under the given business.
     *
     * @param  array<string, mixed>  $data
     */
    public function execute(User $user, Business $business, array $data): Warehouse
    {
        return DB::transaction(function () use ($user, $business, $data) {
            $lockedBusiness = Business::where('id', $business->id)->lockForUpdate()->firstOrFail();

            // Future integration point: enforce subscription warehouse quota atomically here.

            $shop = null;
            if (! empty($data['shop_id'])) {
                $shop = Shop::where('id', (int) $data['shop_id'])
                    ->where('business_id', $lockedBusiness->id)
                    ->first();

                if (! $shop) {
                    throw ValidationException::withMessages([
                        'shop_id' => 'The selected shop does not belong to this business.',
                    ]);
                }
            }

            $type = WarehouseType::from($data['type']);
            $status = WarehouseStatus::from($data['status'] ?? WarehouseStatus::Active->value);
            $isSellable = $type->isEligibleForSale() ? (bool) ($data['is_sellable'] ?? true) : false;

            $isDefault = false;
            if ($shop && $status === WarehouseStatus::Active && $isSellable) {
                $hasDefault = $shop->warehouses()
                    ->where('status', WarehouseStatus::Active->value)
                    ->where('is_default', true)
                    ->exists();

                $isDefault = ! $hasDefault || (bool) ($data['is_default'] ?? false);

                if ($isDefault) {
                    $shop->warehouses()->where('is_default', true)->update(['is_default' => false]);
                }
            }

            $code = ! empty($data['code'])
                ? strtoupper(trim($data['code']))
                : $this->generateUniqueCode($lockedBusiness);

            $warehouse = new Warehouse([
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'code' => $code,
                'type' => $type,
                'phone' => isset($data['phone']) ? PhoneNormalizer::normalize($data['phone']) : null,
                'email' => $data['email'] ?? null,
                'address' => $data['address'] ?? null,
                'division' => $data['division'] ?? null,
                'district' => $data['district'] ?? null,
                'upazila' => $data['upazila'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'is_default' => $isDefault,
                'is_sellable' => $isSellable,
                'description' => $data['description'] ?? null,
                'status' => $status,
            ]);

            $warehouse->business_id = $lockedBusiness->id;
            $warehouse->shop_id = $shop?->id;
            $warehouse->created_by = $user->id;
            $warehouse->save();

            return $warehouse;
        });
    }

    private function generateUniqueCode(Business $business): string
    {
        $count = $business->warehouses()->count() + 1;
        do {
            $code = 'WH-'.str_pad((string) $count, 3, '0', STR_PAD_LEFT);
            $count++;
        } while ($business->warehouses()->where('code', $code)->exists());

        return $code;
    }
}
