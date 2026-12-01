<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_purchase_orders')) {
            Schema::create('grocery_purchase_orders', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_id')->index();
                $table->unsignedBigInteger('purchasing_shop_id')->nullable();
                $table->unsignedBigInteger('receiving_warehouse_id')->index();
                $table->string('order_number', 64);
                $table->date('order_date');
                $table->date('expected_delivery_date')->nullable();
                $table->string('document_status', 32)->default('draft');
                $table->string('receiving_status', 32)->default('not_received');
                $table->string('invoice_matching_status', 32)->default('not_invoiced');
                $table->decimal('estimated_merchandise_total', 18, 6)->default(0);
                $table->unsignedBigInteger('approved_by')->nullable();
                $table->timestamp('approved_at')->nullable();
                $table->timestamp('issued_at')->nullable();
                $table->timestamp('supplier_confirmed_at')->nullable();
                $table->string('supplier_confirmation_ref', 120)->nullable();
                $table->unsignedBigInteger('closed_by')->nullable();
                $table->timestamp('closed_at')->nullable();
                $table->string('closure_reason', 255)->nullable();
                $table->unsignedInteger('version')->default(1);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'order_number'], 'gpo_business_number_unique');
            });
        }

        if (! Schema::hasTable('grocery_purchase_order_items')) {
            Schema::create('grocery_purchase_order_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('purchase_order_id');
                $table->index('purchase_order_id', 'gpoi_order_idx');
                $table->unsignedBigInteger('variant_id');
                $table->unsignedBigInteger('variant_unit_id')->nullable();
                $table->unsignedBigInteger('unit_id');
                $table->decimal('ordered_quantity', 18, 6);
                $table->decimal('base_quantity', 18, 6);
                $table->decimal('accepted_base_quantity', 18, 6)->default(0);
                $table->decimal('rejected_base_quantity', 18, 6)->default(0);
                $table->decimal('cancelled_base_quantity', 18, 6)->default(0);
                $table->decimal('invoiced_base_quantity', 18, 6)->default(0);
                $table->decimal('estimated_unit_price', 18, 6)->default(0);
                $table->decimal('estimated_line_total', 18, 6)->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_goods_receipts')) {
            Schema::create('grocery_goods_receipts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_id')->index();
                $table->unsignedBigInteger('purchase_order_id')->nullable()->index();
                $table->unsignedBigInteger('receiving_warehouse_id')->index();
                $table->string('receipt_number', 64);
                $table->date('receipt_date');
                $table->string('delivery_challan_number', 120)->nullable();
                $table->string('status', 24)->default('draft');
                $table->string('idempotency_key', 120)->nullable()->unique('ggr_idempotency_unique');
                $table->unsignedBigInteger('posted_by')->nullable();
                $table->timestamp('posted_at')->nullable();
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'receipt_number'], 'ggr_business_number_unique');
            });
        }

        if (! Schema::hasTable('grocery_goods_receipt_items')) {
            Schema::create('grocery_goods_receipt_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('goods_receipt_id');
                $table->index('goods_receipt_id', 'ggri_receipt_idx');
                $table->unsignedBigInteger('purchase_order_item_id')->nullable();
                $table->unsignedBigInteger('variant_id');
                $table->unsignedBigInteger('unit_id');
                $table->decimal('delivered_quantity', 18, 6);
                $table->decimal('accepted_quantity', 18, 6);
                $table->decimal('rejected_quantity', 18, 6)->default(0);
                $table->decimal('pending_inspection_quantity', 18, 6)->default(0);
                $table->string('rejection_reason', 64)->nullable();
                $table->decimal('accepted_base_quantity', 18, 6);
                $table->decimal('unit_cost', 18, 6)->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_purchase_invoice_receipt_matches')) {
            Schema::create('grocery_purchase_invoice_receipt_matches', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('purchase_invoice_id');
                $table->unsignedBigInteger('goods_receipt_id');
                $table->index('purchase_invoice_id', 'gpirm_invoice_idx');
                $table->index('goods_receipt_id', 'gpirm_receipt_idx');
                $table->unsignedBigInteger('purchase_order_id')->nullable();
                $table->decimal('matched_quantity', 18, 6);
                $table->decimal('price_variance_amount', 18, 6)->default(0);
                $table->boolean('has_discrepancy')->default(false);
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();

                $table->unique(['purchase_invoice_id', 'goods_receipt_id'], 'gpirm_invoice_receipt_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_purchase_invoice_receipt_matches');
        Schema::dropIfExists('grocery_goods_receipt_items');
        Schema::dropIfExists('grocery_goods_receipts');
        Schema::dropIfExists('grocery_purchase_order_items');
        Schema::dropIfExists('grocery_purchase_orders');
    }
};
