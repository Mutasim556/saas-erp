<?php

namespace Modules\Grocery\Support;

class BangladeshVariantDemoDataset
{
    public static function attributes(): array
    {
        return [
            ['name' => 'Weight', 'name_bn' => 'ওজন', 'values' => ['50g', '100g', '200g', '250g', '500g', '1kg', '2kg', '5kg']],
            ['name' => 'Volume', 'name_bn' => 'আয়তন', 'values' => ['250mL', '500mL', '1L', '2L', '5L']],
            ['name' => 'Flavor', 'name_bn' => 'স্বাদ', 'values' => ['Mango', 'Orange', 'Apple', 'Guava', 'Chocolate', 'Vanilla']],
            ['name' => 'Size', 'name_bn' => 'আকার', 'values' => ['Small', 'Medium', 'Large', 'XL']],
            ['name' => 'Packaging', 'name_bn' => 'প্যাকেজিং', 'values' => ['Bottle', 'Packet', 'Pouch', 'Tin', 'Jar', 'Box']],
            ['name' => 'Grade', 'name_bn' => 'গ্রেড', 'values' => ['Regular', 'Premium', 'Fine', 'Coarse']],
            ['name' => 'Color', 'name_bn' => 'রং', 'values' => ['White', 'Red', 'Green', 'Blue']],
            ['name' => 'Fragrance', 'name_bn' => 'সুগন্ধ', 'values' => ['Lemon', 'Rose', 'Lavender', 'Original']],
        ];
    }

    public static function families(): array
    {
        return [
            [
                'name' => 'Fresh Soybean Oil',
                'name_bn' => 'ফ্রেশ সয়াবিন তেল',
                'category' => 'Cooking Oil',
                'brand' => 'Fresh',
                'type' => 'packaged',
                'base' => 'btl',
                'variants' => [
                    ['attrs' => ['Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL', 'carton' => '24'],
                    ['attrs' => ['Volume' => '1L'], 'net_qty' => '1', 'net_unit' => 'L', 'carton' => '12'],
                    ['attrs' => ['Volume' => '2L'], 'net_qty' => '2', 'net_unit' => 'L', 'carton' => '6'],
                    ['attrs' => ['Volume' => '5L'], 'net_qty' => '5', 'net_unit' => 'L', 'carton' => '4'],
                ],
            ],
            [
                'name' => 'Radhuni Turmeric Powder',
                'name_bn' => 'রাঁধুনী হলুদ গুঁড়া',
                'category' => 'Spices',
                'brand' => 'Radhuni',
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Weight' => '50g'], 'net_qty' => '50', 'net_unit' => 'g', 'carton' => '100'],
                    ['attrs' => ['Weight' => '100g'], 'net_qty' => '100', 'net_unit' => 'g', 'carton' => '48'],
                    ['attrs' => ['Weight' => '200g'], 'net_qty' => '200', 'net_unit' => 'g', 'carton' => '24'],
                ],
            ],
            [
                'name' => 'Radhuni Chilli Powder',
                'name_bn' => 'রাঁধুনী মরিচ গুঁড়া',
                'category' => 'Spices',
                'brand' => 'Radhuni',
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Weight' => '50g'], 'net_qty' => '50', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '100g'], 'net_qty' => '100', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '200g'], 'net_qty' => '200', 'net_unit' => 'g'],
                ],
            ],
            [
                'name' => 'Fruit Juice',
                'name_bn' => 'ফ্রুট জুস',
                'category' => 'Beverages',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'btl',
                'variants' => [
                    ['attrs' => ['Flavor' => 'Mango', 'Volume' => '250mL'], 'net_qty' => '250', 'net_unit' => 'mL'],
                    ['attrs' => ['Flavor' => 'Mango', 'Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL'],
                    ['attrs' => ['Flavor' => 'Orange', 'Volume' => '250mL'], 'net_qty' => '250', 'net_unit' => 'mL'],
                    ['attrs' => ['Flavor' => 'Orange', 'Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL'],
                    ['attrs' => ['Flavor' => 'Apple', 'Volume' => '250mL'], 'net_qty' => '250', 'net_unit' => 'mL'],
                    ['attrs' => ['Flavor' => 'Apple', 'Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL'],
                ],
            ],
            [
                'name' => 'Milk Powder',
                'name_bn' => 'গুঁড়া দুধ',
                'category' => 'Dairy Products',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Weight' => '200g'], 'net_qty' => '200', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '500g'], 'net_qty' => '500', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '1kg'], 'net_qty' => '1', 'net_unit' => 'kg'],
                ],
            ],
            [
                'name' => 'Mineral Water',
                'name_bn' => 'মিনারেল ওয়াটার',
                'category' => 'Beverages',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'btl',
                'variants' => [
                    ['attrs' => ['Volume' => '250mL'], 'net_qty' => '250', 'net_unit' => 'mL', 'carton' => '48'],
                    ['attrs' => ['Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL', 'carton' => '24'],
                    ['attrs' => ['Volume' => '1L'], 'net_qty' => '1', 'net_unit' => 'L', 'carton' => '12'],
                    ['attrs' => ['Volume' => '2L'], 'net_qty' => '2', 'net_unit' => 'L', 'carton' => '6'],
                ],
            ],
            [
                'name' => 'Baby Diapers',
                'name_bn' => 'বেবি ডায়াপার',
                'category' => 'Personal Care',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Size' => 'Small']],
                    ['attrs' => ['Size' => 'Medium']],
                    ['attrs' => ['Size' => 'Large']],
                    ['attrs' => ['Size' => 'XL']],
                ],
            ],
            [
                'name' => 'Ispahani Tea',
                'name_bn' => 'ইস্পাহানী চা',
                'category' => 'Tea and Coffee',
                'brand' => 'Ispahani',
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Weight' => '100g'], 'net_qty' => '100', 'net_unit' => 'g', 'carton' => '48'],
                    ['attrs' => ['Weight' => '200g'], 'net_qty' => '200', 'net_unit' => 'g', 'carton' => '24'],
                    ['attrs' => ['Weight' => '500g'], 'net_qty' => '500', 'net_unit' => 'g', 'carton' => '12'],
                    ['attrs' => ['Weight' => '1kg'], 'net_qty' => '1', 'net_unit' => 'kg'],
                ],
            ],
            [
                'name' => 'Detergent Powder',
                'name_bn' => 'ডিটারজেন্ট পাউডার',
                'category' => 'Cleaning Products',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'pack',
                'variants' => [
                    ['attrs' => ['Weight' => '200g'], 'net_qty' => '200', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '500g'], 'net_qty' => '500', 'net_unit' => 'g'],
                    ['attrs' => ['Weight' => '1kg'], 'net_qty' => '1', 'net_unit' => 'kg'],
                    ['attrs' => ['Weight' => '2kg'], 'net_qty' => '2', 'net_unit' => 'kg'],
                    ['attrs' => ['Weight' => '5kg'], 'net_qty' => '5', 'net_unit' => 'kg'],
                ],
            ],
            [
                'name' => 'Floor Cleaner',
                'name_bn' => 'ফ্লোর ক্লিনার',
                'category' => 'Cleaning Products',
                'brand' => null,
                'type' => 'packaged',
                'base' => 'btl',
                'variants' => [
                    ['attrs' => ['Fragrance' => 'Lemon', 'Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL'],
                    ['attrs' => ['Fragrance' => 'Lemon', 'Volume' => '1L'], 'net_qty' => '1', 'net_unit' => 'L'],
                    ['attrs' => ['Fragrance' => 'Lavender', 'Volume' => '500mL'], 'net_qty' => '500', 'net_unit' => 'mL'],
                    ['attrs' => ['Fragrance' => 'Lavender', 'Volume' => '1L'], 'net_qty' => '1', 'net_unit' => 'L'],
                ],
            ],
        ];
    }
}
