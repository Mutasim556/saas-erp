<?php

namespace Modules\Business\Actions;

use App\Models\User;
use App\Support\PhoneNormalizer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\ShopType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Services\ShopContextService;

class CreateShopAction
{
    public function __construct(
        private readonly ShopContextService $shopContext,
    ) {}

    /**
     * Atomically create a shop under the given business, enforcing primary shop and future quota rules.
     *
     * @param  array<string, mixed>  $data
     */
    public function execute(User $user, Business $business, array $data, ?Request $request = null): Shop
    {
        $shop = DB::transaction(function () use ($user, $business, $data) {
            // Lock parent business row to serialize concurrent shop creation / primary assignment
            $lockedBusiness = Business::where('id', $business->id)->lockForUpdate()->firstOrFail();

            // Future integration point: enforce subscription shop quota atomically here.

            $status = $data['status'] ?? ShopStatus::Active->value;
            $hasActiveShops = $lockedBusiness->shops()->active()->exists();
            $wantsPrimary = (bool) ($data['is_primary'] ?? false);
            $isPrimary = $status === ShopStatus::Active->value && (! $hasActiveShops || $wantsPrimary);

            if ($isPrimary) {
                $lockedBusiness->shops()->where('is_primary', true)->update(['is_primary' => false]);
            }

            $code = ! empty($data['code'])
                ? strtoupper(trim($data['code']))
                : $this->generateUniqueCode($lockedBusiness);

            $slug = $this->generateUniqueSlug($lockedBusiness, $data['name']);

            $shop = new Shop([
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'code' => $code,
                'slug' => $slug,
                'type' => $data['type'] ?? ShopType::Retail->value,
                'phone' => isset($data['phone']) ? PhoneNormalizer::normalize($data['phone']) : null,
                'email' => $data['email'] ?? null,
                'address' => $data['address'] ?? null,
                'division' => $data['division'] ?? null,
                'district' => $data['district'] ?? null,
                'upazila' => $data['upazila'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'is_primary' => $isPrimary,
                'status' => $status,
                'opened_at' => $data['opened_at'] ?? null,
            ]);

            $shop->business_id = $lockedBusiness->id;
            $shop->created_by = $user->id;
            $shop->save();

            return $shop;
        });

        if ($request && $shop->isActive()) {
            $this->shopContext->switchTo($request, $business, $shop);
        }

        return $shop;
    }

    private function generateUniqueCode(Business $business): string
    {
        $count = $business->shops()->count() + 1;
        do {
            $code = 'SHP-'.str_pad((string) $count, 3, '0', STR_PAD_LEFT);
            $count++;
        } while ($business->shops()->where('code', $code)->exists());

        return $code;
    }

    private function generateUniqueSlug(Business $business, string $name): string
    {
        $base = Str::slug($name) ?: 'shop';
        $slug = $base;
        $counter = 1;

        while ($business->shops()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
