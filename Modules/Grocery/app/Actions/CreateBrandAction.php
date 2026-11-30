<?php

namespace Modules\Grocery\Actions;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Brand;

class CreateBrandAction
{
    /**
     * Atomically create a business-scoped grocery brand.
     *
     * @param  array<string, mixed>  $data
     */
    public function execute(User $user, Business $business, array $data): Brand
    {
        return DB::transaction(function () use ($user, $business, $data) {
            $lockedBusiness = Business::where('id', $business->id)->lockForUpdate()->firstOrFail();

            $code = ! empty($data['code'])
                ? strtoupper(trim((string) $data['code']))
                : $this->generateUniqueCode($lockedBusiness);

            $slug = $this->generateUniqueSlug($lockedBusiness, (string) $data['name']);

            $brand = new Brand([
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'code' => $code,
                'slug' => $slug,
                'manufacturer' => $data['manufacturer'] ?? null,
                'country_code' => ! empty($data['country_code']) ? strtoupper((string) $data['country_code']) : null,
                'website' => $data['website'] ?? null,
                'logo' => $data['logo'] ?? null,
                'color' => $data['color'] ?? 'emerald',
                'description' => $data['description'] ?? null,
                'sort_order' => (int) ($data['sort_order'] ?? 0),
                'status' => $data['status'] ?? CategoryStatus::Active->value,
            ]);

            $brand->business_id = $lockedBusiness->id;
            $brand->created_by = $user->id;
            $brand->save();

            return $brand;
        });
    }

    private function generateUniqueCode(Business $business): string
    {
        $count = Brand::forBusiness($business)->count() + 1;
        do {
            $code = 'BRD-'.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
            $count++;
        } while (Brand::forBusiness($business)->where('code', $code)->exists());

        return $code;
    }

    private function generateUniqueSlug(Business $business, string $name): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'brd-'.strtolower(Str::random(6));
        }

        $slug = $base;
        $counter = 1;

        while (Brand::forBusiness($business)->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
