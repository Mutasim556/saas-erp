<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('grocery_sale_invoice_cost_allocations');
        Schema::dropIfExists('grocery_sale_invoice_batch_allocations');
        Schema::dropIfExists('grocery_sale_invoice_stock_allocations');

        Schema::create('grocery_sale_invoice_stock_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_invoice_id');
            $table->unsignedBigInteger('sale_invoice_line_id');
            $table->unsignedBigInteger('stock_movement_id');
            $table->unsignedBigInteger('warehouse_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('unit_id');
            $table->unsignedBigInteger('base_unit_id');
            $table->decimal('sales_quantity', 18, 6);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('before_balance', 18, 6);
            $table->decimal('after_balance', 18, 6);
            $table->string('idempotency_key', 120);
            $table->timestamp('posted_at');
            $table->timestamps();

            $table->foreign('business_id', 'gsisa_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gsisa_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();
            $table->foreign('sale_invoice_line_id', 'gsisa_line_fk')->references('id')->on('grocery_sale_invoice_lines')->cascadeOnDelete();
            $table->foreign('stock_movement_id', 'gsisa_mov_fk')->references('id')->on('grocery_stock_movements')->cascadeOnDelete();
            $table->foreign('warehouse_id', 'gsisa_wh_fk')->references('id')->on('warehouses')->cascadeOnDelete();
            $table->foreign('variant_id', 'gsisa_var_fk')->references('id')->on('grocery_product_variants')->cascadeOnDelete();
            $table->foreign('unit_id', 'gsisa_unit_fk')->references('id')->on('grocery_units');
            $table->foreign('base_unit_id', 'gsisa_bunit_fk')->references('id')->on('grocery_units');

            $table->unique(['business_id', 'idempotency_key'], 'gsisa_biz_idem_unique');
            $table->index(['business_id', 'sale_invoice_id'], 'gsisa_biz_inv_idx');
            $table->index(['business_id', 'variant_id', 'warehouse_id'], 'gsisa_biz_var_wh_idx');
        });

        Schema::create('grocery_sale_invoice_batch_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_invoice_id');
            $table->unsignedBigInteger('sale_invoice_line_id');
            $table->unsignedBigInteger('batch_id');
            $table->unsignedBigInteger('stock_movement_batch_allocation_id')->nullable();
            $table->decimal('allocated_base_quantity', 18, 6);
            $table->decimal('remaining_batch_quantity_after', 18, 6);
            $table->date('expiry_date_snapshot')->nullable();
            $table->string('batch_code_snapshot', 100)->nullable();
            $table->string('manufacturer_lot_snapshot', 100)->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsiba_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gsiba_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();
            $table->foreign('sale_invoice_line_id', 'gsiba_line_fk')->references('id')->on('grocery_sale_invoice_lines')->cascadeOnDelete();
            $table->foreign('batch_id', 'gsiba_batch_fk')->references('id')->on('grocery_batches')->cascadeOnDelete();
            $table->foreign('stock_movement_batch_allocation_id', 'gsiba_smba_fk')->references('id')->on('grocery_stock_movement_batch_allocations')->nullOnDelete();

            $table->index(['business_id', 'sale_invoice_id'], 'gsiba_biz_inv_idx');
            $table->index(['business_id', 'batch_id'], 'gsiba_biz_batch_idx');
        });

        Schema::create('grocery_sale_invoice_cost_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_invoice_id');
            $table->unsignedBigInteger('sale_invoice_line_id');
            $table->unsignedBigInteger('warehouse_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('inventory_valuation_movement_id');
            $table->unsignedBigInteger('inventory_cost_layer_id')->nullable();
            $table->string('valuation_method', 32);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('unit_cost', 18, 6);
            $table->decimal('allocated_cost', 18, 2);
            $table->decimal('allocated_cost_exact', 18, 6);
            $table->decimal('rounding_residual', 18, 6)->default('0.000000');
            $table->decimal('net_sales_excluding_tax', 18, 2);
            $table->decimal('gross_profit', 18, 2);
            $table->timestamp('posted_at');
            $table->timestamps();

            $table->foreign('business_id', 'gsica_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gsica_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();
            $table->foreign('sale_invoice_line_id', 'gsica_line_fk')->references('id')->on('grocery_sale_invoice_lines')->cascadeOnDelete();
            $table->foreign('warehouse_id', 'gsica_wh_fk')->references('id')->on('warehouses')->cascadeOnDelete();
            $table->foreign('variant_id', 'gsica_var_fk')->references('id')->on('grocery_product_variants')->cascadeOnDelete();
            $table->foreign('inventory_valuation_movement_id', 'gsica_ivm_fk')->references('id')->on('grocery_inventory_valuation_movements')->cascadeOnDelete();
            $table->foreign('inventory_cost_layer_id', 'gsica_icl_fk')->references('id')->on('grocery_inventory_cost_layers')->nullOnDelete();

            $table->index(['business_id', 'sale_invoice_id'], 'gsica_biz_inv_idx');
            $table->index(['business_id', 'sale_invoice_line_id'], 'gsica_biz_line_idx');
        });

        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_sale_invoices', 'total_cogs')) {
                $table->decimal('total_cogs', 18, 2)->nullable()->after('final_total');
                $table->decimal('total_gross_profit', 18, 2)->nullable()->after('total_cogs');
                $table->timestamp('stock_posted_at')->nullable()->after('posted_at');
            }
        });

        Schema::table('grocery_sale_invoice_lines', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_sale_invoice_lines', 'allocated_cost_total')) {
                $table->decimal('allocated_cost_total', 18, 2)->nullable()->after('final_payable_amount');
                $table->decimal('gross_profit', 18, 2)->nullable()->after('allocated_cost_total');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_sale_invoice_lines', function (Blueprint $table) {
            $table->dropColumn(['allocated_cost_total', 'gross_profit']);
        });

        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            $table->dropColumn(['total_cogs', 'total_gross_profit', 'stock_posted_at']);
        });

        Schema::dropIfExists('grocery_sale_invoice_cost_allocations');
        Schema::dropIfExists('grocery_sale_invoice_batch_allocations');
        Schema::dropIfExists('grocery_sale_invoice_stock_allocations');
    }
};
