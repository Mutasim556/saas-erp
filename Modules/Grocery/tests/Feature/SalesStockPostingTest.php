<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Enums\CostingMethod;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceStockAllocation;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\InventoryValuationService;
use Modules\Grocery\Services\SalesInvoiceService;
use Modules\Grocery\Services\SalesStockPostingService;
use Modules\Grocery\Services\StockBalanceReconciliationService;
use Modules\Grocery\Services\TaxProfileService;
use Tests\TestCase;

class SalesStockPostingTest extends TestCase
{
    use RefreshDatabase;

    private function createFixture(CostingMethod $method = CostingMethod::WeightedAverage): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier = User::factory()->create(['email_verified_at' => now()]);

        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-test',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $business->users()->attach($cashier->id, ['role' => 'member', 'status' => 'active']);

        InventoryCostingSetting::create([
            'business_id' => $business->id,
            'costing_method' => $method,
            'valuation_pool' => 'variant_warehouse',
            'missing_cost_policy' => 'block',
            'effective_date' => now()->toDateString(),
            'updated_by' => $owner->id,
        ]);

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

        $backupWarehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Reserve Store',
            'code' => 'WH-02',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $kg = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'code' => 'UNIT-KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $gram = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Gram',
            'code' => 'UNIT-G',
            'short_name' => 'g',
            'unit_type' => 'weight',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $pcs = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Packet',
            'code' => 'UNIT-PKT',
            'short_name' => 'pkt',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $box = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Box',
            'code' => 'UNIT-BOX',
            'short_name' => 'box',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $carton = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Carton',
            'code' => 'UNIT-CTN',
            'short_name' => 'ctn',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'name' => 'Staples',
            'code' => 'CAT-01',
            'slug' => 'staples',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $profileSvc = app(TaxProfileService::class);
        $excl5 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'EXCL-5',
            'name' => 'Exclusive VAT 5%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '5',
        ]);

        $riceProduct = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $kg->id,
            'name' => 'Miniket Rice',
            'code' => 'PRD-RICE',
            'slug' => 'miniket-rice',
            'product_type' => 'loose',
            'status' => 'active',
            'tax_profile_id' => $excl5->id,
            'created_by' => $owner->id,
        ]);
        $riceVariant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $riceProduct->id,
            'sku' => 'VAR-RICE',
            'code' => 'VAR-RICE',
            'name' => 'Loose Rice',
            'base_unit_id' => $kg->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $riceGramUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $riceVariant->id,
            'unit_id' => $gram->id,
            'numerator' => '1',
            'denominator' => '1000',
            'is_sales_unit' => true,
            'is_purchase_unit' => false,
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $riceVariant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $pktProduct = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'name' => 'Noodles Pack',
            'code' => 'PRD-NOODLES',
            'slug' => 'noodles-pack',
            'product_type' => 'packaged',
            'status' => 'active',
            'tax_profile_id' => $excl5->id,
            'created_by' => $owner->id,
        ]);
        $pktVariant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $pktProduct->id,
            'sku' => 'VAR-NOODLES',
            'code' => 'VAR-NOODLES',
            'name' => 'Pack',
            'base_unit_id' => $pcs->id,
            'track_batches' => true,
            'track_expiry' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $boxUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $pktVariant->id,
            'unit_id' => $box->id,
            'numerator' => '12',
            'denominator' => '1',
            'is_sales_unit' => true,
            'is_purchase_unit' => true,
            'status' => 'active',
        ]);
        $cartonUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $pktVariant->id,
            'unit_id' => $carton->id,
            'numerator' => '120',
            'denominator' => '1',
            'is_sales_unit' => true,
            'is_purchase_unit' => true,
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $pktVariant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '20.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-001',
            'customer_type' => 'retail',
            'name' => 'Walk-in',
            'is_walk_in' => true,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        return compact(
            'owner', 'cashier', 'business', 'shop', 'warehouse', 'backupWarehouse',
            'kg', 'gram', 'pcs', 'riceVariant', 'riceGramUnit', 'pktVariant', 'boxUnit', 'cartonUnit', 'customer'
        );
    }

    private function receivePurchaseStock(
        array $f,
        ProductVariant $variant,
        Warehouse $warehouse,
        string $qty,
        string $unitCost,
        string $idemKey,
        ?Batch $batch = null,
    ): void {
        $invSvc = app(InventoryService::class);
        $valSvc = app(InventoryValuationService::class);

        $res = $invSvc->postMovement(new StockMovementCommand(
            businessId: $f['business']->id,
            actorId: $f['owner']->id,
            variantId: $variant->id,
            warehouseId: $warehouse->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: $qty,
            unitId: $variant->base_unit_id,
            sourceType: 'purchase_receipt',
            sourceId: 1,
            idempotencyKey: $idemKey,
        ));

        $valSvc->recordIncoming(
            $res['movement'],
            bcmul($qty, $unitCost, 6),
            $f['owner']->id,
            $batch?->id,
            "val-{$idemKey}",
        );

        if ($batch) {
            $bsb = BatchStockBalance::firstOrCreate(
                [
                    'business_id' => $f['business']->id,
                    'batch_id' => $batch->id,
                    'variant_id' => $variant->id,
                    'warehouse_id' => $warehouse->id,
                ],
                ['base_unit_id' => $variant->base_unit_id, 'quantity_on_hand' => '0.000000'],
            );
            $bsb->update(['quantity_on_hand' => bcadd((string) $bsb->quantity_on_hand, $qty, 6)]);
        }
    }

    public function test_scenarios_a_b_c_o_basic_gram_multi_unit_and_draft_protection(): void
    {
        $f = $this->createFixture(CostingMethod::WeightedAverage);
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '100', '60.000000', 'rec-rice-1');
        $pktBatch = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-PKT-1',
            'expiry_date' => now()->addDays(60)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);
        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '200', '12.000000', 'rec-pkt-1', $pktBatch);

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);
        $reconcileSvc = app(StockBalanceReconciliationService::class);

        // Scenario O: Draft creation & validation do NOT deduct stock
        $draft = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [
                ['draft_line_id' => 'l1', 'variant_id' => $f['riceVariant']->id, 'quantity' => 5], // 5 kg
                ['draft_line_id' => 'l2', 'variant_id' => $f['riceVariant']->id, 'variant_unit_id' => $f['riceGramUnit']->id, 'quantity' => 500], // 0.500 kg
                ['draft_line_id' => 'l3', 'variant_id' => $f['pktVariant']->id, 'quantity' => 5], // 5 pkt
                ['draft_line_id' => 'l4', 'variant_id' => $f['pktVariant']->id, 'variant_unit_id' => $f['boxUnit']->id, 'quantity' => 2], // 24 pkt
                ['draft_line_id' => 'l5', 'variant_id' => $f['pktVariant']->id, 'variant_unit_id' => $f['cartonUnit']->id, 'quantity' => 1], // 120 pkt
            ],
        ]);
        $invoiceSvc->validateDraft($draft, $f['owner']);
        $this->assertEquals(100.0, (float) StockBalance::where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);
        $this->assertEquals(200.0, (float) StockBalance::where('variant_id', $f['pktVariant']->id)->first()->quantity_on_hand);

        // Post inventory (Scenarios A + B + C)
        $res = $postingSvc->postInvoiceInventory($draft, $f['owner'], 'post-abc-1');
        $this->assertSame('posted', $res['status']);
        $this->assertFalse($res['idempotent_replay']);

        // Rice: 100 - 5 - 0.500 = 94.500000 kg
        $this->assertEquals(94.5, (float) StockBalance::where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);
        // Noodles: 200 - (5 + 24 + 120 = 149) = 51 pkt
        $this->assertEquals(51.0, (float) StockBalance::where('variant_id', $f['pktVariant']->id)->first()->quantity_on_hand);

        // Reconciliation check passes
        $rec = $reconcileSvc->reconcileSalesInvoice($res['invoice']);
        $this->assertTrue($rec['is_consistent'], implode('; ', $rec['issues']));

        // Scenario I: Duplicate idempotency key does not deduct twice
        $replay = $postingSvc->postInvoiceInventory($draft, $f['owner'], 'post-abc-1');
        $this->assertTrue($replay['idempotent_replay']);
        $this->assertEquals(94.5, (float) StockBalance::where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);
    }

    public function test_scenario_d_m_n_weighted_average_depletion_and_gross_profit(): void
    {
        $f = $this->createFixture(CostingMethod::WeightedAverage);
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '100', '60.000000', 'mwa-1');
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '150', '65.000000', 'mwa-2');
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '200', '70.000000', 'mwa-3');

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);

        // Sell 120 kg -> expected COGS = 7933.33, remaining qty = 330 kg
        $inv1 = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'mwa-l1', 'variant_id' => $f['riceVariant']->id, 'quantity' => 120]],
        ]);
        $post1 = $postingSvc->postInvoiceInventory($inv1, $f['owner'], 'post-mwa-1');
        $this->assertSame('7933.33', $post1['total_cogs']);

        $valBal = InventoryValuationBalance::where('variant_id', $f['riceVariant']->id)->first();
        $this->assertEquals(330.0, (float) $valBal->valued_quantity);
        $this->assertEqualsWithDelta(21816.67, (float) $valBal->known_inventory_value, 0.01);

        // Scenario M: Complete depletion of remaining 330 kg leaves zero quantity and zero value
        $inv2 = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'mwa-l2', 'variant_id' => $f['riceVariant']->id, 'quantity' => 330]],
        ]);
        $postingSvc->postInvoiceInventory($inv2, $f['owner'], 'post-mwa-2');
        $valBalAfter = InventoryValuationBalance::where('variant_id', $f['riceVariant']->id)->first();
        $this->assertEquals(0.0, (float) $valBalAfter->valued_quantity);
        $this->assertEquals(0.0, (float) $valBalAfter->known_inventory_value);

        // Scenario N: Net sales 800, COGS 650 -> Gross Profit 150
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '10', '65.000000', 'gp-rec-1');
        VariantPrice::where('variant_id', $f['riceVariant']->id)->update(['approved_selling_price' => '80.0000']);
        $invGp = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'gp-l1', 'variant_id' => $f['riceVariant']->id, 'quantity' => 10]],
        ]);
        $postGp = $postingSvc->postInvoiceInventory($invGp, $f['owner'], 'post-gp-1');
        $this->assertSame('650.00', $postGp['total_cogs']);
        $this->assertSame('150.00', $postGp['total_gross_profit']);
    }

    public function test_scenarios_e_q_fifo_and_immutable_return_references(): void
    {
        $f = $this->createFixture(CostingMethod::Fifo);
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '100', '60.000000', 'fifo-1');
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '150', '65.000000', 'fifo-2');
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '200', '70.000000', 'fifo-3');

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);

        $inv = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'f1', 'variant_id' => $f['riceVariant']->id, 'quantity' => 120]],
        ]);
        $post = $postingSvc->postInvoiceInventory($inv, $f['owner'], 'post-fifo-1');
        $this->assertSame('7300.00', $post['total_cogs']);

        $valBal = InventoryValuationBalance::where('variant_id', $f['riceVariant']->id)->first();
        $this->assertEquals(330.0, (float) $valBal->valued_quantity);
        $this->assertEquals(22450.0, (float) $valBal->known_inventory_value);

        // Scenario Q: Later purchase at 95.00 does NOT mutate existing SaleInvoiceCostAllocation
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '50', '95.000000', 'fifo-4');
        $allocSum = SaleInvoiceCostAllocation::where('sale_invoice_id', $inv->id)->sum('allocated_cost');
        $this->assertEquals(7300.0, (float) $allocSum);
    }

    public function test_scenarios_f_g_fefo_batch_allocation_and_expired_exclusion(): void
    {
        $f = $this->createFixture(CostingMethod::WeightedAverage);

        $expiredBatch = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-EXP',
            'expiry_date' => now()->subDays(5)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);
        $b1 = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-SOON',
            'expiry_date' => now()->addDays(10)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);
        $b2 = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-LATER',
            'expiry_date' => now()->addDays(30)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);

        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '100', '10.000000', 'bat-rec-exp', $expiredBatch);
        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '25', '10.000000', 'bat-rec-1', $b1);
        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '40', '10.000000', 'bat-rec-2', $b2);

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);

        // Scenario G: Requesting 80 fails even though physical total is 165 (100 is expired, only 65 eligible)
        $tooMuch = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'g1', 'variant_id' => $f['pktVariant']->id, 'quantity' => 65]],
        ]);
        // Add one more line of 16 via direct model/bypass or test 65 vs 70
        $tooMuch->lines()->first()->update(['quantity' => '70.000000', 'base_quantity' => '70.000000']);
        $this->expectException(InsufficientStockException::class);
        $postingSvc->postInvoiceInventory($tooMuch, $f['owner'], 'post-exp-fail');
    }

    public function test_scenario_f_fefo_splits_25_plus_10_correctly(): void
    {
        $f = $this->createFixture(CostingMethod::WeightedAverage);
        $b1 = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-25',
            'expiry_date' => now()->addDays(10)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);
        $b2 = Batch::create([
            'business_id' => $f['business']->id,
            'variant_id' => $f['pktVariant']->id,
            'batch_code' => 'BAT-40',
            'expiry_date' => now()->addDays(30)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $f['owner']->id,
        ]);

        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '25', '10.000000', 'fefo-1', $b1);
        $this->receivePurchaseStock($f, $f['pktVariant'], $f['warehouse'], '40', '10.000000', 'fefo-2', $b2);

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);

        $inv = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'f1', 'variant_id' => $f['pktVariant']->id, 'quantity' => 35]],
        ]);
        $post = $postingSvc->postInvoiceInventory($inv, $f['owner'], 'post-fefo-35');
        $allocs = $post['invoice']->batchAllocations;

        $this->assertCount(2, $allocs);
        $this->assertEquals(25.0, (float) $allocs[0]->allocated_base_quantity);
        $this->assertEquals(10.0, (float) $allocs[1]->allocated_base_quantity);
        $this->assertEquals(0.0, (float) BatchStockBalance::where('batch_id', $b1->id)->first()->quantity_on_hand);
        $this->assertEquals(30.0, (float) BatchStockBalance::where('batch_id', $b2->id)->first()->quantity_on_hand);
    }

    public function test_scenarios_h_j_k_l_p_r_concurrency_rollback_warehouse_unknown_cost_tenant_and_confidentiality(): void
    {
        $f = $this->createFixture(CostingMethod::WeightedAverage);
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['warehouse'], '10', '60.000000', 'conc-1');
        $this->receivePurchaseStock($f, $f['riceVariant'], $f['backupWarehouse'], '100', '60.000000', 'other-wh-1');

        $invoiceSvc = app(SalesInvoiceService::class);
        $postingSvc = app(SalesStockPostingService::class);

        // Scenario H: Cashier A (7) and Cashier B (6) on 10 available -> A succeeds (3 left), B rejected
        $invA = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'ca', 'variant_id' => $f['riceVariant']->id, 'quantity' => 7]],
        ]);
        $invB = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['cashier'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'cb', 'variant_id' => $f['riceVariant']->id, 'quantity' => 6]],
        ]);

        $postingSvc->postInvoiceInventory($invA, $f['owner'], 'post-ca');
        $this->assertEquals(3.0, (float) StockBalance::where('warehouse_id', $f['warehouse']->id)->where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);

        $bFailed = false;
        try {
            $postingSvc->postInvoiceInventory($invB, $f['cashier'], 'post-cb');
        } catch (InsufficientStockException) {
            $bFailed = true;
        }
        $this->assertTrue($bFailed);
        $this->assertEquals(3.0, (float) StockBalance::where('warehouse_id', $f['warehouse']->id)->where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);

        // Scenario K: Selected warehouse has 3, backup warehouse has 100, requesting 5 fails
        $invK = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'ck', 'variant_id' => $f['riceVariant']->id, 'quantity' => 3]],
        ]);
        $invK->lines()->first()->update(['quantity' => '5.000000', 'base_quantity' => '5.000000']);
        $kFailed = false;
        try {
            $postingSvc->postInvoiceInventory($invK, $f['owner'], 'post-ck');
        } catch (InsufficientStockException) {
            $kFailed = true;
        }
        $this->assertTrue($kFailed);

        // Scenario J: Failure after posting inside outer transaction rolls back completely
        $beforeBalance = (float) StockBalance::where('warehouse_id', $f['warehouse']->id)->where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand;
        $invJ = $invoiceSvc->createDraftFromPos($f['business']->id, $f['shop'], $f['warehouse'], $f['owner'], [
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'cj', 'variant_id' => $f['riceVariant']->id, 'quantity' => 2]],
        ]);
        try {
            DB::transaction(function () use ($postingSvc, $invJ, $f) {
                $postingSvc->postInvoiceInventory($invJ, $f['owner'], 'post-cj');
                throw new \RuntimeException('Simulated payment failure');
            });
        } catch (\RuntimeException) {
        }
        $this->assertEquals($beforeBalance, (float) StockBalance::where('warehouse_id', $f['warehouse']->id)->where('variant_id', $f['riceVariant']->id)->first()->quantity_on_hand);
        $this->assertSame(0, SaleInvoiceStockAllocation::where('sale_invoice_id', $invJ->id)->count());

        // Scenario L: Unknown cost (unresolved_cost_quantity > 0) rejected
        InventoryValuationBalance::where('warehouse_id', $f['warehouse']->id)
            ->where('variant_id', $f['riceVariant']->id)
            ->update(['unresolved_cost_quantity' => '1.000000']);
        $lFailed = false;
        try {
            $postingSvc->postInvoiceInventory($invJ, $f['owner'], 'post-cl');
        } catch (InvalidInventoryOperationException) {
            $lFailed = true;
        }
        $this->assertTrue($lFailed);

        // Scenario R: Cashier cannot see confidential cost fields on show(), Owner can
        $cashierShow = $this->actingAs($f['cashier'])->getJson("/grocery/sales-invoices/{$invA->id}");
        $cashierShow->assertOk()->assertJsonPath('can_view_confidential_cost', false);
        $this->assertArrayNotHasKey('cost_allocations', $cashierShow->json('invoice'));
        $this->assertArrayNotHasKey('total_cogs', $cashierShow->json('invoice'));

        $ownerShow = $this->actingAs($f['owner'])->getJson("/grocery/sales-invoices/{$invA->id}");
        $ownerShow->assertOk()->assertJsonPath('can_view_confidential_cost', true);
        $this->assertArrayHasKey('cost_allocations', $ownerShow->json('invoice'));
        $this->assertArrayHasKey('total_cogs', $ownerShow->json('invoice'));

        // Scenario P: Tenant isolation
        $otherOwner = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $otherOwner->id,
            'created_by' => $otherOwner->id,
            'name' => 'Other Business',
            'slug' => 'other-biz',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($otherOwner->id, ['role' => 'owner', 'status' => 'active']);
        $this->actingAs($otherOwner)->getJson("/grocery/sales-invoices/{$invA->id}")->assertNotFound();
    }
}
