<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Modules\Business\Models\Business;
use Modules\Grocery\Actions\CreateBrandAction;
use Modules\Grocery\Models\Brand;

class BangladeshBrandTemplates
{
    /**
     * @return list<array{name: string, name_bn: string, color: string}>
     */
    public static function all(): array
    {
        return [
            ['name' => 'Radhuni', 'name_bn' => 'রাঁধুনী', 'color' => 'red'],
            ['name' => 'PRAN', 'name_bn' => 'প্রাণ', 'color' => 'emerald'],
            ['name' => 'Fresh', 'name_bn' => 'ফ্রেশ', 'color' => 'blue'],
            ['name' => 'Teer', 'name_bn' => 'তীর', 'color' => 'amber'],
            ['name' => 'ACI Pure', 'name_bn' => 'এসিআই পিওর', 'color' => 'indigo'],
            ['name' => 'Pusti', 'name_bn' => 'পুষ্টি', 'color' => 'orange'],
            ['name' => 'Bashundhara', 'name_bn' => 'বসুন্ধরা', 'color' => 'cyan'],
            ['name' => 'Ruchi', 'name_bn' => 'রুচি', 'color' => 'red'],
            ['name' => 'Chashi', 'name_bn' => 'চাষী', 'color' => 'amber'],
            ['name' => 'Ispahani', 'name_bn' => 'ইস্পাহানি', 'color' => 'emerald'],
            ['name' => 'Finlay', 'name_bn' => 'ফিনলে', 'color' => 'emerald'],
            ['name' => 'Olympic', 'name_bn' => 'অলিম্পিক', 'color' => 'orange'],
            ['name' => 'Danish', 'name_bn' => 'ড্যানিশ', 'color' => 'blue'],
            ['name' => 'Partex', 'name_bn' => 'পারটেক্স', 'color' => 'indigo'],
            ['name' => 'Aarong Dairy', 'name_bn' => 'আড়ং ডেইরি', 'color' => 'blue'],
            ['name' => 'Milk Vita', 'name_bn' => 'মিল্ক ভিটা', 'color' => 'cyan'],
            ['name' => 'Farm Fresh', 'name_bn' => 'ফার্ম ফ্রেশ', 'color' => 'emerald'],
            ['name' => 'Igloo', 'name_bn' => 'ইগলু', 'color' => 'pink'],
            ['name' => 'Polar', 'name_bn' => 'পোলার', 'color' => 'violet'],
            ['name' => 'Bombay Sweets', 'name_bn' => 'বোম্বে সুইটস', 'color' => 'amber'],
            ['name' => 'Unbranded', 'name_bn' => 'ব্র্যান্ডবিহীন', 'color' => 'indigo'],
        ];
    }

    /**
     * @return array{created: int, existing: int}
     */
    public static function importForBusiness(User $user, Business $business, CreateBrandAction $action): array
    {
        $created = 0;
        $existing = 0;

        foreach (self::all() as $index => $tpl) {
            if (Brand::forBusiness($business)->where('name', $tpl['name'])->exists()) {
                $existing++;

                continue;
            }

            $action->execute($user, $business, [
                ...$tpl,
                'sort_order' => $index + 1,
            ]);
            $created++;
        }

        return [
            'created' => $created,
            'existing' => $existing,
        ];
    }
}
