<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Modules\Business\Models\Business;
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Models\Category;

class BangladeshSubcategoryTemplates
{
    /**
     * @return array<string, list<array{name: string, name_bn: string, icon: string, color: string}>>
     */
    public static function groups(): array
    {
        return [
            'Rice and Grains' => [
                ['name' => 'Rice', 'name_bn' => 'চাল', 'icon' => 'Wheat', 'color' => 'amber'],
                ['name' => 'Wheat', 'name_bn' => 'গম', 'icon' => 'Wheat', 'color' => 'orange'],
                ['name' => 'Chira', 'name_bn' => 'চিড়া', 'icon' => 'Wheat', 'color' => 'amber'],
                ['name' => 'Puffed Rice', 'name_bn' => 'মুড়ি', 'icon' => 'Package', 'color' => 'orange'],
                ['name' => 'Other Grains', 'name_bn' => 'অন্যান্য শস্য', 'icon' => 'Wheat', 'color' => 'emerald'],
            ],
            'Flour and Atta' => [
                ['name' => 'Atta', 'name_bn' => 'আটা', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Maida', 'name_bn' => 'ময়দা', 'icon' => 'Package', 'color' => 'orange'],
                ['name' => 'Semolina', 'name_bn' => 'সুজি', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Rice Flour', 'name_bn' => 'চালের গুঁড়া', 'icon' => 'Package', 'color' => 'cyan'],
                ['name' => 'Gram Flour', 'name_bn' => 'বেসন', 'icon' => 'Package', 'color' => 'orange'],
            ],
            'Pulses and Lentils' => [
                ['name' => 'Red Lentils', 'name_bn' => 'মসুর ডাল', 'icon' => 'Bean', 'color' => 'red'],
                ['name' => 'Mung Dal', 'name_bn' => 'মুগ ডাল', 'icon' => 'Bean', 'color' => 'amber'],
                ['name' => 'Chickpeas', 'name_bn' => 'ছোলা', 'icon' => 'Bean', 'color' => 'orange'],
                ['name' => 'Split Peas', 'name_bn' => 'মটর ডাল', 'icon' => 'Bean', 'color' => 'emerald'],
                ['name' => 'Black Gram', 'name_bn' => 'মাষকলাই ডাল', 'icon' => 'Bean', 'color' => 'indigo'],
            ],
            'Cooking Oil' => [
                ['name' => 'Soybean Oil', 'name_bn' => 'সয়াবিন তেল', 'icon' => 'Droplet', 'color' => 'amber'],
                ['name' => 'Mustard Oil', 'name_bn' => 'সরিষার তেল', 'icon' => 'Droplet', 'color' => 'orange'],
                ['name' => 'Sunflower Oil', 'name_bn' => 'সূর্যমুখী তেল', 'icon' => 'Droplet', 'color' => 'amber'],
                ['name' => 'Palm Oil', 'name_bn' => 'পাম তেল', 'icon' => 'Droplet', 'color' => 'red'],
                ['name' => 'Rice Bran Oil', 'name_bn' => 'রাইস ব্র্যান তেল', 'icon' => 'Droplet', 'color' => 'emerald'],
            ],
            'Spices' => [
                ['name' => 'Whole Spices', 'name_bn' => 'গোটা মসলা', 'icon' => 'Sparkles', 'color' => 'red'],
                ['name' => 'Ground Spices', 'name_bn' => 'গুঁড়া মসলা', 'icon' => 'Sparkles', 'color' => 'orange'],
                ['name' => 'Mixed Spices', 'name_bn' => 'মিশ্র মসলা', 'icon' => 'Sparkles', 'color' => 'amber'],
                ['name' => 'Cooking Pastes', 'name_bn' => 'মসলার পেস্ট', 'icon' => 'Sparkles', 'color' => 'emerald'],
                ['name' => 'Herbs and Seasonings', 'name_bn' => 'হার্বস ও সিজনিং', 'icon' => 'Leaf', 'color' => 'emerald'],
            ],
            'Sugar and Salt' => [
                ['name' => 'Sugar', 'name_bn' => 'চিনি', 'icon' => 'Package', 'color' => 'cyan'],
                ['name' => 'Salt', 'name_bn' => 'লবণ', 'icon' => 'Package', 'color' => 'blue'],
                ['name' => 'Jaggery', 'name_bn' => 'গুড়', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Sweeteners', 'name_bn' => 'মিষ্টিকারক', 'icon' => 'Package', 'color' => 'pink'],
            ],
            'Dairy Products' => [
                ['name' => 'Liquid Milk', 'name_bn' => 'তরল দুধ', 'icon' => 'Milk', 'color' => 'blue'],
                ['name' => 'Powdered Milk', 'name_bn' => 'গুঁড়া দুধ', 'icon' => 'Milk', 'color' => 'cyan'],
                ['name' => 'Yogurt', 'name_bn' => 'দই', 'icon' => 'Milk', 'color' => 'indigo'],
                ['name' => 'Butter', 'name_bn' => 'মাখন', 'icon' => 'Milk', 'color' => 'amber'],
                ['name' => 'Ghee', 'name_bn' => 'ঘি', 'icon' => 'Droplet', 'color' => 'amber'],
                ['name' => 'Cheese', 'name_bn' => 'পনির', 'icon' => 'Milk', 'color' => 'orange'],
                ['name' => 'Condensed Milk', 'name_bn' => 'কনডেন্সড মিল্ক', 'icon' => 'Milk', 'color' => 'blue'],
            ],
            'Eggs' => [
                ['name' => 'Chicken Eggs', 'name_bn' => 'মুরগির ডিম', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Duck Eggs', 'name_bn' => 'হাঁসের ডিম', 'icon' => 'Package', 'color' => 'cyan'],
                ['name' => 'Quail Eggs', 'name_bn' => 'কোয়েলের ডিম', 'icon' => 'Package', 'color' => 'orange'],
            ],
            'Snacks and Biscuits' => [
                ['name' => 'Biscuits', 'name_bn' => 'বিস্কুট', 'icon' => 'Cookie', 'color' => 'orange'],
                ['name' => 'Chips', 'name_bn' => 'চিপস', 'icon' => 'Cookie', 'color' => 'amber'],
                ['name' => 'Chanachur', 'name_bn' => 'চানাচুর', 'icon' => 'Cookie', 'color' => 'red'],
                ['name' => 'Chocolate', 'name_bn' => 'চকলেট', 'icon' => 'Cookie', 'color' => 'violet'],
                ['name' => 'Candy', 'name_bn' => 'ক্যান্ডি', 'icon' => 'Sparkles', 'color' => 'pink'],
                ['name' => 'Cakes', 'name_bn' => 'কেক', 'icon' => 'Cookie', 'color' => 'orange'],
                ['name' => 'Noodles', 'name_bn' => 'নুডলস', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Crackers', 'name_bn' => 'ক্র্যাকার্স', 'icon' => 'Cookie', 'color' => 'indigo'],
            ],
            'Beverages' => [
                ['name' => 'Soft Drinks', 'name_bn' => 'কোমল পানীয়', 'icon' => 'CupSoda', 'color' => 'red'],
                ['name' => 'Fruit Juice', 'name_bn' => 'ফলের রস', 'icon' => 'CupSoda', 'color' => 'orange'],
                ['name' => 'Mineral Water', 'name_bn' => 'মিনারেল পানি', 'icon' => 'Droplet', 'color' => 'cyan'],
                ['name' => 'Energy Drinks', 'name_bn' => 'এনার্জি ড্রিংক', 'icon' => 'CupSoda', 'color' => 'indigo'],
                ['name' => 'Powdered Drinks', 'name_bn' => 'গুঁড়া পানীয়', 'icon' => 'CupSoda', 'color' => 'amber'],
            ],
            'Tea and Coffee' => [
                ['name' => 'Black Tea', 'name_bn' => 'কালো চা', 'icon' => 'CupSoda', 'color' => 'emerald'],
                ['name' => 'Green Tea', 'name_bn' => 'সবুজ চা', 'icon' => 'Leaf', 'color' => 'emerald'],
                ['name' => 'Instant Coffee', 'name_bn' => 'ইনস্ট্যান্ট কফি', 'icon' => 'CupSoda', 'color' => 'amber'],
                ['name' => 'Ground Coffee', 'name_bn' => 'গুঁড়া কফি', 'icon' => 'CupSoda', 'color' => 'orange'],
                ['name' => 'Tea Bags', 'name_bn' => 'টি ব্যাগ', 'icon' => 'Package', 'color' => 'indigo'],
            ],
            'Fruits and Vegetables' => [
                ['name' => 'Fresh Fruits', 'name_bn' => 'তাজা ফল', 'icon' => 'Apple', 'color' => 'red'],
                ['name' => 'Fresh Vegetables', 'name_bn' => 'তাজা সবজি', 'icon' => 'Carrot', 'color' => 'emerald'],
                ['name' => 'Leafy Vegetables', 'name_bn' => 'শাক', 'icon' => 'Leaf', 'color' => 'emerald'],
                ['name' => 'Potatoes', 'name_bn' => 'আলু', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Onions and Garlic', 'name_bn' => 'পেঁয়াজ ও রসুন', 'icon' => 'Package', 'color' => 'pink'],
                ['name' => 'Dry Fruits', 'name_bn' => 'শুুকনো ফল', 'icon' => 'Apple', 'color' => 'orange'],
            ],
            'Frozen Foods' => [
                ['name' => 'Frozen Meat', 'name_bn' => 'হিমায়িত মাংস', 'icon' => 'Package', 'color' => 'red'],
                ['name' => 'Frozen Fish', 'name_bn' => 'হিমায়িত মাছ', 'icon' => 'Fish', 'color' => 'blue'],
                ['name' => 'Frozen Snacks', 'name_bn' => 'হিমায়িত নাস্তা', 'icon' => 'Cookie', 'color' => 'amber'],
                ['name' => 'Frozen Vegetables', 'name_bn' => 'হিমায়িত সবজি', 'icon' => 'Leaf', 'color' => 'emerald'],
                ['name' => 'Ice Cream', 'name_bn' => 'আইসক্রিম', 'icon' => 'Sparkles', 'color' => 'pink'],
            ],
            'Baby Care' => [
                ['name' => 'Baby Food', 'name_bn' => 'শিশু খাদ্য', 'icon' => 'Apple', 'color' => 'orange'],
                ['name' => 'Baby Formula', 'name_bn' => 'শিশুর ফর্মুলা দুধ', 'icon' => 'Milk', 'color' => 'blue'],
                ['name' => 'Diapers', 'name_bn' => 'ডায়াপার', 'icon' => 'Package', 'color' => 'cyan'],
                ['name' => 'Baby Wipes', 'name_bn' => 'বেবি ওয়াইপস', 'icon' => 'Sparkles', 'color' => 'pink'],
                ['name' => 'Baby Toiletries', 'name_bn' => 'শিশুর প্রসাধনী', 'icon' => 'Droplet', 'color' => 'violet'],
            ],
            'Personal Care' => [
                ['name' => 'Soap', 'name_bn' => 'সাবান', 'icon' => 'Sparkles', 'color' => 'cyan'],
                ['name' => 'Shampoo', 'name_bn' => 'শ্যাম্পু', 'icon' => 'Droplet', 'color' => 'violet'],
                ['name' => 'Toothpaste', 'name_bn' => 'টুথপেস্ট', 'icon' => 'Sparkles', 'color' => 'blue'],
                ['name' => 'Toothbrush', 'name_bn' => 'টুথব্রাশ', 'icon' => 'Package', 'color' => 'emerald'],
                ['name' => 'Hair Oil', 'name_bn' => 'চুলের তেল', 'icon' => 'Droplet', 'color' => 'amber'],
                ['name' => 'Skin Care', 'name_bn' => 'ত্বকের যত্ন', 'icon' => 'Sparkles', 'color' => 'pink'],
                ['name' => 'Sanitary Products', 'name_bn' => 'স্যানিটারি পণ্য', 'icon' => 'Package', 'color' => 'indigo'],
            ],
            'Household Products' => [
                ['name' => 'Kitchen Accessories', 'name_bn' => 'রান্নাঘরের সরঞ্জাম', 'icon' => 'House', 'color' => 'indigo'],
                ['name' => 'Tissue and Paper', 'name_bn' => 'টিস্যু ও কাগজ', 'icon' => 'Package', 'color' => 'cyan'],
                ['name' => 'Plastic Products', 'name_bn' => 'প্লাস্টিক পণ্য', 'icon' => 'Package', 'color' => 'blue'],
                ['name' => 'Foil and Food Wrap', 'name_bn' => 'ফয়েল ও ফুড র্যাপ', 'icon' => 'Package', 'color' => 'amber'],
                ['name' => 'Matches and Lighters', 'name_bn' => 'ম্যাচ ও লাইটার', 'icon' => 'Sparkles', 'color' => 'orange'],
            ],
            'Cleaning Products' => [
                ['name' => 'Laundry Detergent', 'name_bn' => 'কাপড় ধোয়ার ডিটারজেন্ট', 'icon' => 'Droplet', 'color' => 'blue'],
                ['name' => 'Dishwashing Products', 'name_bn' => 'বাসন পরিষ্কারের পণ্য', 'icon' => 'Droplet', 'color' => 'emerald'],
                ['name' => 'Floor Cleaner', 'name_bn' => 'মেঝে পরিষ্কারক', 'icon' => 'Sparkles', 'color' => 'cyan'],
                ['name' => 'Toilet Cleaner', 'name_bn' => 'টয়লেট পরিষ্কারক', 'icon' => 'Droplet', 'color' => 'indigo'],
                ['name' => 'Glass Cleaner', 'name_bn' => 'কাচ পরিষ্কারক', 'icon' => 'Sparkles', 'color' => 'blue'],
                ['name' => 'Disinfectants', 'name_bn' => 'জীবাণুনাশক', 'icon' => 'Sparkles', 'color' => 'red'],
            ],
            'Other' => [
                ['name' => 'Stationery', 'name_bn' => 'স্টেশনারি', 'icon' => 'Package', 'color' => 'indigo'],
                ['name' => 'Pet Food', 'name_bn' => 'পোষা প্রাণীর খাবার', 'icon' => 'ShoppingBasket', 'color' => 'amber'],
                ['name' => 'Batteries', 'name_bn' => 'ব্যাটারি', 'icon' => 'Package', 'color' => 'red'],
                ['name' => 'Miscellaneous', 'name_bn' => 'বিবিধ পণ্য', 'icon' => 'ShoppingBasket', 'color' => 'violet'],
            ],
        ];
    }

    /**
     * @return array{created: int, existing: int, skipped_parents: list<string>}
     */
    public static function importForBusiness(User $user, Business $business, CreateCategoryAction $action): array
    {
        $created = 0;
        $existing = 0;
        $skippedParents = [];

        foreach (self::groups() as $parentName => $subcategories) {
            $parent = Category::forBusiness($business)
                ->root()
                ->where('name', $parentName)
                ->first();

            if (! $parent || ! $parent->isActive()) {
                $skippedParents[] = $parentName;

                continue;
            }

            foreach ($subcategories as $index => $sub) {
                $exists = Category::forBusiness($business)
                    ->where('parent_id', $parent->id)
                    ->where('name', $sub['name'])
                    ->exists();

                if ($exists) {
                    $existing++;

                    continue;
                }

                $action->execute($user, $business, [
                    ...$sub,
                    'parent_id' => $parent->id,
                    'sort_order' => $index + 1,
                ]);
                $created++;
            }
        }

        return [
            'created' => $created,
            'existing' => $existing,
            'skipped_parents' => $skippedParents,
        ];
    }
}
