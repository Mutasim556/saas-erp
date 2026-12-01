<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Database\Seeders\GroceryProductDemoSeeder;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Support\BangladeshProductDemoDataset;
use Tests\TestCase;

class ProductDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_seeder_seeds_60_products_idempotently(): void
    {
        $this->assertCount(60, BangladeshProductDemoDataset::all());

        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $categories = [
            'Rice and Grains', 'Flour and Atta', 'Pulses and Lentils', 'Cooking Oil',
            'Spices', 'Sugar and Salt', 'Dairy Products', 'Eggs',
            'Snacks and Biscuits', 'Beverages', 'Tea and Coffee',
            'Fruits and Vegetables', 'Personal Care', 'Cleaning Products',
        ];
        foreach ($categories as $i => $catName) {
            Category::forceCreate([
                'business_id' => $business->id,
                'created_by' => $user->id,
                'name' => $catName,
                'code' => 'CAT-'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
                'slug' => str($catName)->slug()->toString(),
                'status' => 'active',
            ]);
        }

        $units = [
            ['kg', 'Kilogram', 'weight', true, 3],
            ['g', 'Gram', 'weight', true, 2],
            ['L', 'Liter', 'volume', true, 3],
            ['mL', 'Milliliter', 'volume', true, 2],
            ['pcs', 'Piece', 'count', false, 0],
            ['doz', 'Dozen', 'count', false, 0],
            ['pack', 'Pack', 'package', false, 0],
            ['btl', 'Bottle', 'package', false, 0],
            ['jar', 'Jar', 'package', false, 0],
            ['sack', 'Sack', 'package', false, 0],
            ['bag', 'Bag', 'package', false, 0],
            ['ctn', 'Carton', 'package', false, 0],
            ['tray', 'Tray', 'package', false, 0],
        ];
        foreach ($units as $i => [$short, $name, $type, $dec, $prec]) {
            Unit::create([
                'business_id' => $business->id,
                'name' => $name,
                'short_name' => $short,
                'code' => 'UNIT-'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
                'unit_type' => $type,
                'allow_decimal' => $dec,
                'decimal_precision' => $prec,
                'status' => 'active',
            ]);
        }

        $seeder = app(GroceryProductDemoSeeder::class);
        $dry = $seeder->seedForBusiness($business->id, $user->id, true);
        $this->assertSame(60, $dry['created']);
        $this->assertSame(0, Product::where('business_id', $business->id)->count());

        $first = $seeder->seedForBusiness($business->id, $user->id);
        $this->assertSame(60, $first['created']);
        $this->assertSame(60, Product::where('business_id', $business->id)->count());

        $second = $seeder->seedForBusiness($business->id, $user->id);
        $this->assertSame(0, $second['created']);
        $this->assertSame(60, $second['existing']);
    }
}
