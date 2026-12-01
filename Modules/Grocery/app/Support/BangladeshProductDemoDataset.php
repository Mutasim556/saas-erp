<?php

namespace Modules\Grocery\Support;

class BangladeshProductDemoDataset
{
    public static function all(): array
    {
        return [
            // Rice and Grains
            ['name' => 'Miniket Rice', 'name_bn' => 'মিনিকেট চাল', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg', 'extra' => [['unit' => 'sack', 'num' => '50', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Nazirshail Rice', 'name_bn' => 'নাজিরশাইল চাল', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg', 'extra' => [['unit' => 'sack', 'num' => '25', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Atap Rice', 'name_bn' => 'আতপ চাল', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Chinigura Rice', 'name_bn' => 'চিনিগুঁড়া চাল', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Chira', 'name_bn' => 'চিড়া', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Puffed Rice', 'name_bn' => 'মুড়ি', 'category' => 'Rice and Grains', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],

            // Flour and Atta
            ['name' => 'Loose Atta', 'name_bn' => 'খোলা আটা', 'category' => 'Flour and Atta', 'brand' => null, 'type' => 'loose', 'base' => 'kg', 'extra' => [['unit' => 'bag', 'num' => '25', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Loose Maida', 'name_bn' => 'খোলা ময়দা', 'category' => 'Flour and Atta', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Semolina', 'name_bn' => 'সুজি', 'category' => 'Flour and Atta', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Fresh Atta 1kg', 'name_bn' => 'ফ্রেশ আটা', 'category' => 'Flour and Atta', 'brand' => 'Fresh', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '1', 'net_unit' => 'kg'],

            // Pulses and Lentils
            ['name' => 'Red Lentils', 'name_bn' => 'মসুর ডাল', 'category' => 'Pulses and Lentils', 'brand' => null, 'type' => 'loose', 'base' => 'kg', 'extra' => [['unit' => 'sack', 'num' => '25', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Mung Dal', 'name_bn' => 'মুগ ডাল', 'category' => 'Pulses and Lentils', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Chickpeas', 'name_bn' => 'ছোলা', 'category' => 'Pulses and Lentils', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Split Peas', 'name_bn' => 'মটর ডাল', 'category' => 'Pulses and Lentils', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],

            // Cooking Oil
            ['name' => 'Loose Soybean Oil', 'name_bn' => 'খোলা সয়াবিন তেল', 'category' => 'Cooking Oil', 'brand' => null, 'type' => 'loose', 'base' => 'L'],
            ['name' => 'Loose Mustard Oil', 'name_bn' => 'খোলা সরিষার তেল', 'category' => 'Cooking Oil', 'brand' => null, 'type' => 'loose', 'base' => 'L'],
            ['name' => 'Fresh Soybean Oil 1L', 'name_bn' => 'ফ্রেশ সয়াবিন তেল ১ লিটার', 'category' => 'Cooking Oil', 'brand' => 'Fresh', 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '1', 'net_unit' => 'L', 'extra' => [['unit' => 'ctn', 'num' => '12', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Fresh Soybean Oil 2L', 'name_bn' => 'ফ্রেশ সয়াবিন তেল ২ লিটার', 'category' => 'Cooking Oil', 'brand' => 'Fresh', 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '2', 'net_unit' => 'L', 'extra' => [['unit' => 'ctn', 'num' => '6', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Fresh Soybean Oil 5L', 'name_bn' => 'ফ্রেশ সয়াবিন তেল ৫ লিটার', 'category' => 'Cooking Oil', 'brand' => 'Fresh', 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '5', 'net_unit' => 'L', 'extra' => [['unit' => 'ctn', 'num' => '4', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Teer Soybean Oil 1L', 'name_bn' => 'তীর সয়াবিন তেল ১ লিটার', 'category' => 'Cooking Oil', 'brand' => 'Teer', 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '1', 'net_unit' => 'L'],

            // Spices
            ['name' => 'Whole Cumin', 'name_bn' => 'জিরা', 'category' => 'Spices', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Whole Coriander', 'name_bn' => 'ধনিয়া', 'category' => 'Spices', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Dry Red Chilli', 'name_bn' => 'শুকনা মরিচ', 'category' => 'Spices', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Radhuni Turmeric Powder 100g', 'name_bn' => 'রাঁধুনী হলুদ গুঁড়া ১০০ গ্রাম', 'category' => 'Spices', 'brand' => 'Radhuni', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '100', 'net_unit' => 'g', 'extra' => [['unit' => 'ctn', 'num' => '48', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Radhuni Chilli Powder 100g', 'name_bn' => 'রাঁধুনী মরিচ গুঁড়া ১০০ গ্রাম', 'category' => 'Spices', 'brand' => 'Radhuni', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '100', 'net_unit' => 'g'],
            ['name' => 'Radhuni Coriander Powder 100g', 'name_bn' => 'রাঁধুনী ধনিয়া গুঁড়া ১০০ গ্রাম', 'category' => 'Spices', 'brand' => 'Radhuni', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '100', 'net_unit' => 'g'],
            ['name' => 'Radhuni Cumin Powder 50g', 'name_bn' => 'রাঁধুনী জিরা গুঁড়া ৫০ গ্রাম', 'category' => 'Spices', 'brand' => 'Radhuni', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '50', 'net_unit' => 'g'],

            // Sugar and Salt
            ['name' => 'Loose Sugar', 'name_bn' => 'খোলা চিনি', 'category' => 'Sugar and Salt', 'brand' => null, 'type' => 'loose', 'base' => 'kg', 'extra' => [['unit' => 'sack', 'num' => '50', 'purchase' => true, 'sales' => false]]],
            ['name' => 'ACI Pure Salt 1kg', 'name_bn' => 'এসিআই পিওর লবণ ১ কেজি', 'category' => 'Sugar and Salt', 'brand' => 'ACI', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '1', 'net_unit' => 'kg'],
            ['name' => 'Jaggery', 'name_bn' => 'গুড়', 'category' => 'Sugar and Salt', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],

            // Dairy Products
            ['name' => 'Milk Vita Milk 1L', 'name_bn' => 'মিল্ক ভিটা দুধ ১ লিটার', 'category' => 'Dairy Products', 'brand' => 'Milk Vita', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '1', 'net_unit' => 'L', 'expiry' => true],
            ['name' => 'Aarong Dairy Milk 500mL', 'name_bn' => 'আড়ং ডেইরি দুধ ৫০০ মি.লি.', 'category' => 'Dairy Products', 'brand' => 'Aarong Dairy', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '500', 'net_unit' => 'mL', 'expiry' => true],
            ['name' => 'Milk Powder 500g', 'name_bn' => 'গুঁড়া দুধ ৫০০ গ্রাম', 'category' => 'Dairy Products', 'brand' => null, 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '500', 'net_unit' => 'g', 'expiry' => true],
            ['name' => 'Butter 200g', 'name_bn' => 'মাখন ২০০ গ্রাম', 'category' => 'Dairy Products', 'brand' => null, 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '200', 'net_unit' => 'g', 'expiry' => true],
            ['name' => 'Ghee 200g', 'name_bn' => 'ঘি ২০০ গ্রাম', 'category' => 'Dairy Products', 'brand' => null, 'type' => 'packaged', 'base' => 'jar', 'net_qty' => '200', 'net_unit' => 'g', 'expiry' => true],

            // Eggs
            ['name' => 'Chicken Eggs', 'name_bn' => 'মুরগির ডিম', 'category' => 'Eggs', 'brand' => null, 'type' => 'loose', 'base' => 'pcs', 'extra' => [['unit' => 'doz', 'num' => '12', 'purchase' => true, 'sales' => true], ['unit' => 'tray', 'num' => '30', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Duck Eggs', 'name_bn' => 'হাঁসের ডিম', 'category' => 'Eggs', 'brand' => null, 'type' => 'loose', 'base' => 'pcs', 'extra' => [['unit' => 'doz', 'num' => '12', 'purchase' => true, 'sales' => true]]],

            // Snacks and Biscuits
            ['name' => 'Olympic Biscuits', 'name_bn' => 'অলিম্পিক বিস্কুট', 'category' => 'Snacks and Biscuits', 'brand' => 'Olympic', 'type' => 'packaged', 'base' => 'pack'],
            ['name' => 'PRAN Chanachur 150g', 'name_bn' => 'প্রাণ চানাচুর ১৫০ গ্রাম', 'category' => 'Snacks and Biscuits', 'brand' => 'PRAN', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '150', 'net_unit' => 'g'],
            ['name' => 'Bombay Sweets Potato Chips', 'name_bn' => 'বোম্বে সুইটস পটেটো চিপস', 'category' => 'Snacks and Biscuits', 'brand' => 'Bombay Sweets', 'type' => 'packaged', 'base' => 'pack'],
            ['name' => 'Instant Noodles', 'name_bn' => 'ইনস্ট্যান্ট নুডুলস', 'category' => 'Snacks and Biscuits', 'brand' => null, 'type' => 'packaged', 'base' => 'pack'],
            ['name' => 'Chocolate Bar', 'name_bn' => 'চকলেট বার', 'category' => 'Snacks and Biscuits', 'brand' => null, 'type' => 'packaged', 'base' => 'pcs'],

            // Beverages
            ['name' => 'Mineral Water 500mL', 'name_bn' => 'মিনারেল ওয়াটার ৫০০ মি.লি.', 'category' => 'Beverages', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '500', 'net_unit' => 'mL', 'extra' => [['unit' => 'ctn', 'num' => '24', 'purchase' => true, 'sales' => false]]],
            ['name' => 'Mineral Water 1L', 'name_bn' => 'মিনারেল ওয়াটার ১ লিটার', 'category' => 'Beverages', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '1', 'net_unit' => 'L'],
            ['name' => 'PRAN Mango Drink 250mL', 'name_bn' => 'প্রাণ ম্যাংগো ড্রিংক ২৫০ মি.লি.', 'category' => 'Beverages', 'brand' => 'PRAN', 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '250', 'net_unit' => 'mL'],
            ['name' => 'Soft Drink 500mL', 'name_bn' => 'সফট ড্রিংক ৫০০ মি.লি.', 'category' => 'Beverages', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '500', 'net_unit' => 'mL'],

            // Tea and Coffee
            ['name' => 'Ispahani Tea 200g', 'name_bn' => 'ইস্পাহানী চা ২০০ গ্রাম', 'category' => 'Tea and Coffee', 'brand' => 'Ispahani', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '200', 'net_unit' => 'g'],
            ['name' => 'Finlay Tea 200g', 'name_bn' => 'ফিনলে চা ২০০ গ্রাম', 'category' => 'Tea and Coffee', 'brand' => 'Finlay', 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '200', 'net_unit' => 'g'],
            ['name' => 'Instant Coffee 100g', 'name_bn' => 'ইনস্ট্যান্ট কফি ১০০ গ্রাম', 'category' => 'Tea and Coffee', 'brand' => null, 'type' => 'packaged', 'base' => 'jar', 'net_qty' => '100', 'net_unit' => 'g'],

            // Fruits and Vegetables
            ['name' => 'Potatoes', 'name_bn' => 'আলু', 'category' => 'Fruits and Vegetables', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Onions', 'name_bn' => 'পেঁয়াজ', 'category' => 'Fruits and Vegetables', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Garlic', 'name_bn' => 'রসুন', 'category' => 'Fruits and Vegetables', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],
            ['name' => 'Green Chilli', 'name_bn' => 'কাঁচা মরিচ', 'category' => 'Fruits and Vegetables', 'brand' => null, 'type' => 'loose', 'base' => 'kg'],

            // Personal Care
            ['name' => 'Bath Soap 100g', 'name_bn' => 'গোসলের সাবান ১০০ গ্রাম', 'category' => 'Personal Care', 'brand' => null, 'type' => 'packaged', 'base' => 'pcs', 'net_qty' => '100', 'net_unit' => 'g'],
            ['name' => 'Shampoo 200mL', 'name_bn' => 'শ্যাম্পু ২০০ মি.লি.', 'category' => 'Personal Care', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '200', 'net_unit' => 'mL'],
            ['name' => 'Toothpaste 100g', 'name_bn' => 'টুথপেস্ট ১০০ গ্রাম', 'category' => 'Personal Care', 'brand' => null, 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '100', 'net_unit' => 'g'],

            // Cleaning Products
            ['name' => 'Detergent Powder 500g', 'name_bn' => 'ডিটারজেন্ট পাউডার ৫০০ গ্রাম', 'category' => 'Cleaning Products', 'brand' => null, 'type' => 'packaged', 'base' => 'pack', 'net_qty' => '500', 'net_unit' => 'g'],
            ['name' => 'Dishwashing Liquid 500mL', 'name_bn' => 'ডিশওয়াশিং লিকুইড ৫০০ মি.লি.', 'category' => 'Cleaning Products', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '500', 'net_unit' => 'mL'],
            ['name' => 'Floor Cleaner 1L', 'name_bn' => 'ফ্লোর ক্লিনার ১ লিটার', 'category' => 'Cleaning Products', 'brand' => null, 'type' => 'packaged', 'base' => 'btl', 'net_qty' => '1', 'net_unit' => 'L'],
            ['name' => 'Laundry Soap', 'name_bn' => 'কাপড় কাচার সাবান', 'category' => 'Cleaning Products', 'brand' => null, 'type' => 'packaged', 'base' => 'pcs'],
        ];
    }
}
