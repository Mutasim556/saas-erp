<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\GoodsReceipt;
use Modules\Grocery\Models\GoodsReceiptItem;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseExpenseCategory;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseOrder;
use Modules\Grocery\Models\PurchaseOrderItem;
use Modules\Grocery\Models\PurchaseReturn;
use Modules\Grocery\Models\PurchaseReturnItem;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierPayment;
use Modules\Grocery\Models\SupplierPaymentAllocation;
use Modules\Grocery\Models\SupplierPaymentTender;
use Modules\Grocery\Models\SupplierProduct;
use Modules\Grocery\Models\SupplierType;
use Modules\Grocery\Services\GoodsReceiptService;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchaseLandedCostService;
use Modules\Grocery\Services\PurchaseOrderService;
use Modules\Grocery\Services\PurchasePostingService;
use Modules\Grocery\Services\PurchaseReturnService;
use Modules\Grocery\Services\SupplierPaymentService;

class GroceryPurchaseSupplierDemoSeeder extends Seeder
{
    public function runForBusiness(Business $business, int $actorId, bool $dryRun = false, bool $post = true): array
    {
        $warehouse = Warehouse::query()->where('business_id', $business->id)->first();
        if (! $warehouse) {
            $shop = \Modules\Business\Models\Shop::query()->where('business_id', $business->id)->first()
                ?? \Modules\Business\Models\Shop::forceCreate([
                    'business_id' => $business->id,
                    'name' => 'Main Shop',
                    'slug' => 'main-shop-' . $business->id,
                    'code' => 'SHOP-01',
                    'created_by' => $actorId,
                ]);
            $warehouse = Warehouse::forceCreate([
                'business_id' => $business->id,
                'shop_id' => $shop->id,
                'name' => 'Main Warehouse',
                'code' => 'WH-01',
                'created_by' => $actorId,
            ]);
        }

        $variants = ProductVariant::query()->where('business_id', $business->id)->limit(15)->get();
        if ($variants->isEmpty()) {
            return ['status' => 'skipped', 'reason' => 'No product variants found'];
        }

        if ($dryRun) {
            return [
                'status' => 'dry_run',
                'business' => $business->slug,
                'planned_suppliers' => 15,
                'planned_purchase_orders' => 20,
                'planned_goods_receipts' => 25,
                'planned_purchase_invoices' => 15,
                'planned_supplier_payments' => 30,
                'planned_purchase_returns' => 15,
            ];
        }

        $supplierNames = [
            ['SUP-DEMO-01', 'Bengal Rice Traders', 'বেঙ্গল রাইস ট্রেডার্স'],
            ['SUP-DEMO-02', 'Dhaka Grocery Distribution', 'ঢাকা গ্রোসারি ডিস্ট্রিবিউশন'],
            ['SUP-DEMO-03', 'Capital Edible Oil Supply', 'ক্যাপিটাল এডিবল অয়েল সাপ্লাই'],
            ['SUP-DEMO-04', 'Green Farm Produce', 'গ্রিন ফার্ম প্রডিউস'],
            ['SUP-DEMO-05', 'Metro Dairy Distribution', 'মেট্রো ডেইরি ডিস্ট্রিবিউশন'],
            ['SUP-DEMO-06', 'Golden Grain Wholesale', 'গোল্ডেন গ্রেইন হোলসেল'],
            ['SUP-DEMO-07', 'City Spice Trading', 'সিটি স্পাইস ট্রেডিং'],
            ['SUP-DEMO-08', 'Fresh Beverage Supply', 'ফ্রেশ বেভারেজ সাপ্লাই'],
            ['SUP-DEMO-09', 'Riverland Fish Supply', 'রিভারল্যান্ড ফিশ সাপ্লাই'],
            ['SUP-DEMO-10', 'Farmhouse Egg Supply', 'ফার্মহাউস এগ সাপ্লাই'],
            ['SUP-DEMO-11', 'Daily Bread Distribution', 'ডেইলি ব্রেড ডিস্ট্রিবিউশন'],
            ['SUP-DEMO-12', 'Prime Household Supply', 'প্রাইম হাউসহোল্ড সাপ্লাই'],
            ['SUP-DEMO-13', 'Eastern Food Imports', 'ইস্টার্ন ফুড ইমপোর্টস'],
            ['SUP-DEMO-14', 'Local Vegetable Market Supply', 'লোকাল ভেজিটেবল মার্কেট সাপ্লাই'],
            ['SUP-DEMO-15', 'Northern Pulses Supply', 'নর্দার্ন পালসেস সাপ্লাই'],
        ];

        $typeDefs = [
            ['DIST', 'Distributor', 'ডিস্ট্রিবিউটর'],
            ['WHOL', 'Wholesaler', 'পাইকার'],
            ['MFG', 'Manufacturer', 'উৎপাদনকারী'],
            ['IMP', 'Importer', 'আমদানিকারক'],
            ['FARM', 'Producer / Farm', 'কৃষক / খামার'],
        ];
        $types = [];
        foreach ($typeDefs as [$tCode, $tName, $tNameBn]) {
            $types[] = SupplierType::firstOrCreate(
                ['business_id' => $business->id, 'code' => $tCode],
                ['name' => $tName, 'name_bn' => $tNameBn, 'status' => 'active', 'created_by' => $actorId]
            );
        }

        $termsList = ['credit', 'cash_and_credit', 'credit', 'cash', 'advance'];
        $suppliers = [];
        foreach ($supplierNames as $idx => [$code, $name, $nameBn]) {
            $terms = $termsList[$idx % count($termsList)];
            $isCredit = in_array($terms, ['credit', 'cash_and_credit'], true);
            $sup = Supplier::updateOrCreate(
                ['business_id' => $business->id, 'supplier_code' => $code],
                [
                    'name' => $name,
                    'name_bn' => $nameBn,
                    'supplier_type_id' => $types[$idx % count($types)]->id,
                    'primary_phone' => '01700000' . str_pad((string) ($idx + 10), 3, '0', STR_PAD_LEFT),
                    'payment_terms_type' => $terms,
                    'credit_period_days' => $isCredit ? 30 : 0,
                    'credit_limit' => $isCredit ? (100000 + $idx * 25000) : 0,
                    'default_lead_time_days' => 2 + ($idx % 4),
                    'is_preferred' => $idx < 6,
                    'status' => 'active',
                    'created_by' => $actorId,
                ]
            );
            $suppliers[] = $sup;
        }

        $allVariants = ProductVariant::query()->where('business_id', $business->id)->limit(30)->get();
        foreach ($suppliers as $sIdx => $sup) {
            for ($k = 0; $k < 6; $k++) {
                $v = $allVariants[($sIdx * 2 + $k) % $allVariants->count()];
                SupplierProduct::firstOrCreate(
                    ['business_id' => $business->id, 'supplier_id' => $sup->id, 'variant_id' => $v->id],
                    [
                        'supplier_product_code' => "{$sup->supplier_code}-{$v->sku}",
                        'minimum_order_quantity' => 5,
                        'order_multiple' => 1,
                        'lead_time_days' => $sup->default_lead_time_days ?? 2,
                        'is_preferred' => $k < 2,
                        'status' => 'active',
                    ]
                );
            }
        }

        $cashMethod = PaymentMethod::firstOrCreate(
            ['business_id' => $business->id, 'code' => 'CASH'],
            ['name' => 'Cash', 'name_bn' => 'নগদ', 'method_type' => 'cash', 'status' => 'active', 'created_by' => $actorId]
        );
        $bankMethod = PaymentMethod::firstOrCreate(
            ['business_id' => $business->id, 'code' => 'BANK'],
            ['name' => 'Bank Transfer', 'name_bn' => 'ব্যাংক ট্রান্সফার', 'method_type' => 'bank', 'requires_reference' => true, 'status' => 'active', 'created_by' => $actorId]
        );

        $cashAccount = FinancialAccount::firstOrCreate(
            ['business_id' => $business->id, 'name' => 'Demo Main Cash'],
            ['account_type' => 'cash', 'opening_balance' => 5000000, 'current_balance' => 5000000, 'is_initialized' => true, 'status' => 'active', 'created_by' => $actorId]
        );
        $bankAccount = FinancialAccount::firstOrCreate(
            ['business_id' => $business->id, 'name' => 'Demo City Bank'],
            ['account_type' => 'bank', 'opening_balance' => 5000000, 'current_balance' => 5000000, 'is_initialized' => true, 'status' => 'active', 'created_by' => $actorId]
        );

        PurchaseExpenseCategory::firstOrCreate(
            ['business_id' => $business->id, 'code' => 'TRANS'],
            ['name' => 'Transportation', 'name_bn' => 'পরিবহন', 'default_cost_treatment' => 'capitalizable', 'default_allocation_method' => 'proportional_net_value', 'status' => 'active', 'created_by' => $actorId]
        );

        $poService = app(PurchaseOrderService::class);
        $grnService = app(GoodsReceiptService::class);

        // 1. 20 Purchase Orders + 25 Goods Receipts
        $poStatuses = ['draft', 'pending_approval', 'approved', 'approved', 'issued', 'closed'];
        for ($i = 1; $i <= 20; $i++) {
            $num = str_pad((string) $i, 3, '0', STR_PAD_LEFT);
            $supplier = $suppliers[($i - 1) % count($suppliers)];
            $variant = $variants[($i - 1) % $variants->count()];

            $po = PurchaseOrder::firstOrCreate(
                ['business_id' => $business->id, 'order_number' => "PO-DEMO-{$num}"],
                [
                    'supplier_id' => $supplier->id,
                    'receiving_warehouse_id' => $warehouse->id,
                    'order_date' => now()->subDays(25 - $i)->toDateString(),
                    'estimated_merchandise_total' => 50000,
                    'document_status' => $poStatuses[($i - 1) % count($poStatuses)],
                    'created_by' => $actorId,
                ]
            );

            if ($po->items()->count() === 0) {
                $poItem = PurchaseOrderItem::create([
                    'business_id' => $business->id,
                    'purchase_order_id' => $po->id,
                    'variant_id' => $variant->id,
                    'unit_id' => $variant->base_unit_id,
                    'ordered_quantity' => 500,
                    'base_quantity' => 500,
                    'estimated_unit_price' => 100,
                    'estimated_line_total' => 50000,
                ]);

                if ($post && $i <= 15) {
                    $grn = GoodsReceipt::firstOrCreate(
                        ['business_id' => $business->id, 'receipt_number' => "GRN-DEMO-{$num}"],
                        [
                            'supplier_id' => $supplier->id,
                            'purchase_order_id' => $po->id,
                            'receiving_warehouse_id' => $warehouse->id,
                            'receipt_date' => now()->subDays(20 - $i)->toDateString(),
                            'delivery_challan_number' => "CH-{$num}",
                            'created_by' => $actorId,
                        ]
                    );
                    if ($grn->items()->count() === 0) {
                        GoodsReceiptItem::create([
                            'business_id' => $business->id,
                            'goods_receipt_id' => $grn->id,
                            'purchase_order_item_id' => $poItem->id,
                            'variant_id' => $variant->id,
                            'unit_id' => $variant->base_unit_id,
                            'delivered_quantity' => 250,
                            'accepted_quantity' => 240,
                            'rejected_quantity' => 10,
                            'rejection_reason' => 'damaged',
                            'accepted_base_quantity' => 240,
                            'unit_cost' => 100,
                        ]);
                        $grnService->post($grn, $actorId, ['idempotency_key' => "demo-grn-{$num}"]);
                    }
                }
            }
        }

        // Additional 10 partial GRNs (total 25 GRNs)
        for ($i = 21; $i <= 30; $i++) {
            $num = str_pad((string) $i, 3, '0', STR_PAD_LEFT);
            $po = PurchaseOrder::where('business_id', $business->id)->where('order_number', 'PO-DEMO-00' . (($i % 9) + 1))->first();
            if (! $po) continue;
            $poItem = $po->items()->first();
            if (! $poItem) continue;

            $grn = GoodsReceipt::firstOrCreate(
                ['business_id' => $business->id, 'receipt_number' => "GRN-DEMO-{$num}"],
                [
                    'supplier_id' => $po->supplier_id,
                    'purchase_order_id' => $po->id,
                    'receiving_warehouse_id' => $warehouse->id,
                    'receipt_date' => now()->subDays(10)->toDateString(),
                    'delivery_challan_number' => "CH-{$num}",
                    'created_by' => $actorId,
                ]
            );
            if ($grn->items()->count() === 0 && $post) {
                GoodsReceiptItem::create([
                    'business_id' => $business->id,
                    'goods_receipt_id' => $grn->id,
                    'purchase_order_item_id' => $poItem->id,
                    'variant_id' => $poItem->variant_id,
                    'unit_id' => $poItem->unit_id,
                    'delivered_quantity' => 100,
                    'accepted_quantity' => 100,
                    'accepted_base_quantity' => 100,
                    'unit_cost' => 100,
                ]);
                $grnService->post($grn, $actorId, ['idempotency_key' => "demo-grn-{$num}"]);
            }
        }

        // 2. 15 Posted Purchase Invoices + 30 Supplier Payments + 15 Purchase Returns
        $payService = app(SupplierPaymentService::class);
        $retService = app(PurchaseReturnService::class);
        $reasons = ['damaged_during_delivery', 'expired_product', 'manufacturing_defect', 'wrong_product', 'excess_delivery'];

        for ($i = 1; $i <= 15; $i++) {
            $num = str_pad((string) $i, 3, '0', STR_PAD_LEFT);
            $supplier = $suppliers[($i - 1) % count($suppliers)];
            $variant = $variants[($i - 1) % $variants->count()];
            $rate = 60 + ($i * 2);

            $inv = PurchaseInvoice::firstOrCreate(
                ['business_id' => $business->id, 'invoice_number' => "PI-DEMO-{$num}"],
                [
                    'receiving_warehouse_id' => $warehouse->id,
                    'supplier_id' => $supplier->id,
                    'invoice_date' => now()->subDays(20 - $i)->toDateString(),
                    'payment_arrangement' => 'credit',
                    'document_status' => 'draft',
                    'created_by' => $actorId,
                ]
            );

            if ($inv->items()->count() === 0) {
                app(PurchaseItemService::class)->syncItems($inv, $actorId, [
                    ['variant_id' => $variant->id, 'quantity' => 200, 'unit_purchase_price' => $rate],
                ]);
                app(PurchaseLandedCostService::class)->recalculate($inv);
                if ($post) {
                    app(PurchasePostingService::class)->post($inv, $actorId, [
                        'idempotency_key' => "demo-pi-{$num}",
                        'receipt_confirmed' => true,
                    ]);
                }
            }

            if ($post && $inv->fresh()->document_status === 'posted') {
                // 2 payments per invoice = 30 Supplier Payments
                for ($p = 1; $p <= 2; $p++) {
                    $pNum = str_pad((string) (($i - 1) * 2 + $p), 3, '0', STR_PAD_LEFT);
                    $pay = SupplierPayment::firstOrCreate(
                        ['business_id' => $business->id, 'payment_number' => "SP-DEMO-{$pNum}"],
                        [
                            'supplier_id' => $supplier->id,
                            'payment_date' => now()->subDays(15 - $i)->toDateString(),
                            'payment_purpose' => $p === 2 ? 'advance' : 'invoice_settlement',
                            'total_payment_amount' => 4000,
                            'status' => 'draft',
                            'created_by' => $actorId,
                        ]
                    );
                    if ($pay->tenders()->count() === 0) {
                        SupplierPaymentTender::create([
                            'business_id' => $business->id,
                            'supplier_payment_id' => $pay->id,
                            'payment_method_id' => $p === 1 ? $cashMethod->id : $bankMethod->id,
                            'financial_account_id' => $p === 1 ? $cashAccount->id : $bankAccount->id,
                            'amount' => 4000,
                        ]);
                        if ($p === 1) {
                            SupplierPaymentAllocation::create([
                                'business_id' => $business->id,
                                'supplier_id' => $supplier->id,
                                'supplier_payment_id' => $pay->id,
                                'target_type' => 'purchase_invoice',
                                'target_id' => $inv->id,
                                'allocated_amount' => 4000,
                                'effective_date' => now()->toDateString(),
                                'status' => 'draft',
                            ]);
                        }
                        $payService->postPayment($pay, $actorId, ['idempotency_key' => "demo-sp-{$pNum}"]);
                    }
                }

                // 15 Purchase Returns
                $ret = PurchaseReturn::firstOrCreate(
                    ['business_id' => $business->id, 'return_number' => "PR-DEMO-{$num}"],
                    [
                        'supplier_id' => $supplier->id,
                        'purchase_invoice_id' => $inv->id,
                        'return_warehouse_id' => $warehouse->id,
                        'return_date' => now()->subDays(10 - ($i % 8))->toDateString(),
                        'return_reason' => $reasons[($i - 1) % count($reasons)],
                        'created_by' => $actorId,
                    ]
                );
                if ($ret->items()->count() === 0) {
                    $invItem = $inv->items()->first();
                    PurchaseReturnItem::create([
                        'business_id' => $business->id,
                        'purchase_return_id' => $ret->id,
                        'purchase_invoice_item_id' => $invItem->id,
                        'variant_id' => $variant->id,
                        'unit_id' => $variant->base_unit_id,
                        'quantity' => 5,
                        'base_quantity' => 5,
                        'unit_credit_rate' => $rate,
                        'expected_credit_amount' => 5 * $rate,
                    ]);
                    $retService->dispatch($ret, $actorId, ['idempotency_key' => "demo-pr-{$num}"]);
                }
            }
        }

        return [
            'status' => 'completed',
            'business' => $business->slug,
            'suppliers' => Supplier::where('business_id', $business->id)->count(),
            'purchase_orders' => PurchaseOrder::where('business_id', $business->id)->count(),
            'goods_receipts' => GoodsReceipt::where('business_id', $business->id)->count(),
            'purchase_invoices' => PurchaseInvoice::where('business_id', $business->id)->count(),
            'supplier_payments' => SupplierPayment::where('business_id', $business->id)->count(),
            'purchase_returns' => PurchaseReturn::where('business_id', $business->id)->count(),
        ];
    }
}
