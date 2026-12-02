<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\BusinessTaxSetting;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\TaxProfile;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\TaxProfileService;
use Modules\Grocery\Services\TaxResolutionService;
use Tests\TestCase;

class PosTaxTest extends TestCase
{
    use RefreshDatabase;

    private function createTaxFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier = User::factory()->create(['email_verified_at' => now()]);

        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Tax Test Mart',
            'slug' => 'tax-test-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $business->users()->attach($cashier->id, ['role' => 'member', 'status' => 'active']);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Shop',
            'code' => 'SHP-01',
            'slug' => 'main-shop',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Sales Floor',
            'code' => 'WH-01',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $pcs = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Piece',
            'code' => 'UNIT-PCS',
            'short_name' => 'pcs',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'name' => 'General',
            'code' => 'CAT-01',
            'slug' => 'general',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $profileSvc = app(TaxProfileService::class);
        $excl5 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'EXCL-5',
            'name' => 'Exclusive 5%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '5',
            'effective_from' => now()->subDays(10),
        ]);
        $incl5 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'INCL-5',
            'name' => 'Inclusive 5%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'inclusive',
            'rate' => '5',
        ]);
        $excl10 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'EXCL-10',
            'name' => 'Exclusive 10%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '10',
        ]);
        $exempt = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'EXEMPT',
            'name' => 'Exempt',
            'classification' => 'exempt',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '0',
        ]);
        $zeroRated = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'ZERO',
            'name' => 'Zero Rated',
            'classification' => 'zero_rated',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '0',
        ]);

        $makeVariant = function (string $name, string $sku, string $price, ?int $taxProfileId) use ($business, $category, $pcs, $warehouse, $owner) {
            $product = Product::forceCreate([
                'business_id' => $business->id,
                'category_id' => $category->id,
                'name' => $name,
                'code' => 'PRD-' . $sku,
                'slug' => strtolower($sku),
                'product_type' => 'packaged',
                'base_unit_id' => $pcs->id,
                'tax_profile_id' => $taxProfileId,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);
            $variant = ProductVariant::forceCreate([
                'business_id' => $business->id,
                'product_id' => $product->id,
                'name' => $name,
                'sku' => $sku,
                'code' => 'VAR-' . $sku,
                'base_unit_id' => $pcs->id,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);
            StockBalance::forceCreate([
                'business_id' => $business->id,
                'warehouse_id' => $warehouse->id,
                'variant_id' => $variant->id,
                'base_unit_id' => $pcs->id,
                'quantity_on_hand' => '500.000000',
            ]);
            VariantPrice::forceCreate([
                'business_id' => $business->id,
                'variant_id' => $variant->id,
                'pricing_channel' => 'retail',
                'approved_selling_price' => $price,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);

            return $variant;
        };

        $vExcl5 = $makeVariant('Item Excl 5', 'EX5', '100.0000', $excl5->id);
        $vIncl5 = $makeVariant('Item Incl 5', 'IN5', '105.0000', $incl5->id);
        $vExcl10 = $makeVariant('Item Excl 10', 'EX10', '300.0000', $excl10->id);
        $vExempt = $makeVariant('Item Exempt', 'EXM', '500.0000', $exempt->id);
        $vZero = $makeVariant('Item Zero', 'ZER', '200.0000', $zeroRated->id);
        $vUnresolved = $makeVariant('Item Unresolved', 'UNR', '100.0000', null);

        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-001',
            'customer_type' => 'retail',
            'name' => 'Tax Buyer',
            'is_walk_in' => false,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        return compact(
            'owner', 'cashier', 'business', 'shop', 'warehouse', 'category',
            'excl5', 'incl5', 'excl10', 'exempt', 'zeroRated',
            'vExcl5', 'vIncl5', 'vExcl10', 'vExempt', 'vZero', 'vUnresolved',
            'customer',
        );
    }

    public function test_exclusive_inclusive_discounts_and_mixed_tax_scenarios(): void
    {
        $f = $this->createTaxFixture();

        // Scenario A: Exclusive 5% (100 -> tax 5.00, payable 105.00)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'a1',
                    'variant_id' => $f['vExcl5']->id,
                    'quantity' => 1,
                    'unit_price' => '100',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('additional_tax_total', '5.00')
            ->assertJsonPath('included_tax_total', '0.00')
            ->assertJsonPath('net_sales_excluding_tax', '100.00')
            ->assertJsonPath('final_payable_total', '105.00');

        // Scenario B: Inclusive 5% (105 -> net 100.00, included tax 5.00, payable 105.00)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'b1',
                    'variant_id' => $f['vIncl5']->id,
                    'quantity' => 1,
                    'unit_price' => '105',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('included_tax_total', '5.00')
            ->assertJsonPath('additional_tax_total', '0.00')
            ->assertJsonPath('net_sales_excluding_tax', '100.00')
            ->assertJsonPath('final_payable_total', '105.00');

        // Scenario C: Combined discounts + Exclusive 5% (1000 - 100 - 50 = 850 -> tax 42.50, payable 892.50)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'invoice_discount_type' => 'fixed',
                'invoice_discount_input' => 50,
                'items' => [[
                    'draft_line_id' => 'c1',
                    'variant_id' => $f['vExcl5']->id,
                    'quantity' => 10, // 1000
                    'unit_price' => '100',
                    'line_discount_type' => 'fixed',
                    'line_discount_input' => 100,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('final_before_tax', '850.00')
            ->assertJsonPath('additional_tax_total', '42.50')
            ->assertJsonPath('final_payable_total', '892.50');

        // Scenario D: Discounted Inclusive 5% (850 -> incl tax 40.48, net 809.52, payable 850.00)
        $vIncl850 = ProductVariant::find($f['vIncl5']->id);
        VariantPrice::where('variant_id', $vIncl850->id)->update(['approved_selling_price' => '100.0000']);
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'invoice_discount_type' => 'fixed',
                'invoice_discount_input' => 50,
                'items' => [[
                    'draft_line_id' => 'd1',
                    'variant_id' => $vIncl850->id,
                    'quantity' => 10, // 1000
                    'unit_price' => '100',
                    'line_discount_type' => 'fixed',
                    'line_discount_input' => 100,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('included_tax_total', '40.48')
            ->assertJsonPath('net_sales_excluding_tax', '809.52')
            ->assertJsonPath('final_payable_total', '850.00');

        // Scenario E & F: Mixed tax invoice (500 exempt + 400 incl 5% + 300 excl 10% + 200 zero)
        // Expected: discounted 1400, incl 19.05, addl 30.00, total tax 49.05, payable 1430.00
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [
                    ['draft_line_id' => 'm1', 'variant_id' => $f['vExempt']->id, 'quantity' => 1, 'unit_price' => '500'],
                    ['draft_line_id' => 'm2', 'variant_id' => $vIncl850->id, 'quantity' => 4, 'unit_price' => '100'],
                    ['draft_line_id' => 'm3', 'variant_id' => $f['vExcl10']->id, 'quantity' => 1, 'unit_price' => '300'],
                    ['draft_line_id' => 'm4', 'variant_id' => $f['vZero']->id, 'quantity' => 1, 'unit_price' => '200'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('final_before_tax', '1400.00')
            ->assertJsonPath('included_tax_total', '19.05')
            ->assertJsonPath('additional_tax_total', '30.00')
            ->assertJsonPath('total_tax', '49.05')
            ->assertJsonPath('final_payable_total', '1430.00')
            ->assertJsonPath('exempt_sales', '500.00')
            ->assertJsonPath('zero_rated_sales', '200.00');
    }

    public function test_unresolved_tax_effective_dates_stale_draft_and_authorization(): void
    {
        $f = $this->createTaxFixture();
        $profileSvc = app(TaxProfileService::class);
        $resolver = app(TaxResolutionService::class);

        // Scenario G: Unresolved tax warning when mandatory
        BusinessTaxSetting::create([
            'business_id' => $f['business']->id,
            'require_tax_configured_for_sale' => true,
            'default_inclusion_mode' => 'exclusive',
        ]);

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'u1',
                    'variant_id' => $f['vUnresolved']->id,
                    'quantity' => 1,
                    'unit_price' => '100',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('unresolved_tax_count', 1)
            ->assertJsonPath('items.0.validation_status', 'tax_unresolved');

        // Scenario L: Unauthorized cashier rejected from mutating tax settings or profiles (403)
        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->post('/grocery/settings/tax/profiles', [
                'code' => 'HACK-10',
                'name' => 'Hack',
                'classification' => 'standard_taxable',
                'component_name' => 'VAT',
                'calculation_method' => 'percentage',
                'price_inclusion_mode' => 'exclusive',
                'rate' => 10,
            ])
            ->assertForbidden();

        // Scenario H & M: Effective-date rate versioning & stale draft tax detection
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->putJson('/grocery/pos/draft', [
                'workspace_key' => 'tax-draft',
                'customer_id' => $f['customer']->id,
                'items' => [[
                    'draft_line_id' => 't1',
                    'variant_id' => $f['vExcl5']->id,
                    'quantity' => 1,
                    'unit_price' => '100',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('additional_tax_total', '5.00');

        // Add new 7.5% rate version effective now
        $newVer = $profileSvc->addRateVersion($f['excl5'], $f['owner']->id, [
            'rate' => '7.5',
            'effective_from' => now()->subMinute(),
            'reason' => 'Statutory rate revision',
        ]);

        // Historical date resolution still gets 5%
        $oldResolved = $resolver->resolveForVariant($f['business']->id, $f['vExcl5'], $f['shop']->id, now()->subDays(5));
        $this->assertSame(0, bccomp((string) $oldResolved['rate'], '5', 4));

        // Recovering draft detects tax_rate_changed & recalculates 7.50
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->getJson('/grocery/pos/draft?workspace_key=tax-draft')
            ->assertOk()
            ->assertJsonPath('draft.has_errors', true)
            ->assertJsonPath('draft.items.0.validation_status', 'tax_rate_changed')
            ->assertJsonPath('draft.additional_tax_total', '7.50')
            ->assertJsonPath('draft.items.0.tax_rate_version_id', $newVer->id);

        // Scenario N & O: Tenant isolation & zero stock deduction
        $otherOwner = User::factory()->create();
        $otherBiz = Business::create([
            'owner_id' => $otherOwner->id,
            'created_by' => $otherOwner->id,
            'name' => 'Other Tax Biz',
            'slug' => 'other-tax-biz',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($otherOwner->id, ['role' => 'owner', 'status' => 'active']);

        $this->actingAs($otherOwner)
            ->withSession(['active_business_id' => $otherBiz->id])
            ->put("/grocery/settings/tax/profiles/{$f['excl5']->id}", [
                'name' => 'Hijack',
                'classification' => 'standard_taxable',
                'component_name' => 'VAT',
                'calculation_method' => 'percentage',
                'price_inclusion_mode' => 'exclusive',
                'status' => 'active',
            ])
            ->assertNotFound();

        $this->assertSame(0, bccomp((string) StockBalance::where('variant_id', $f['vExcl5']->id)->value('quantity_on_hand'), '500', 6));
        $this->assertSame(0, CustomerAccountEntry::count());
    }
}
