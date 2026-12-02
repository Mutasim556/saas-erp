<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_restricted_stock_balances')) {
            Schema::create('grocery_restricted_stock_balances', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('warehouse_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->string('condition_type', 32); // damaged, expired, quarantined, inspection_required
            $table->decimal('quantity', 18, 6)->default('0.000000');
            $table->decimal('impaired_cost_total', 18, 6)->default('0.000000');
            $table->unsignedBigInteger('last_sales_return_id')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'grsb_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('variant_id', 'grsb_var_fk')->references('id')->on('grocery_product_variants')->cascadeOnDelete();
            $table->foreign('warehouse_id', 'grsb_wh_fk')->references('id')->on('warehouses')->cascadeOnDelete();
            $table->unique(['business_id', 'variant_id', 'warehouse_id', 'condition_type', 'batch_id'], 'grsb_pool_uq');
            $table->index(['business_id', 'condition_type'], 'grsb_biz_cond_idx');
            });
        }

        if (! Schema::hasTable('grocery_sales_returns')) {
            Schema::create('grocery_sales_returns', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('shop_id')->nullable();
            $table->unsignedBigInteger('receiving_warehouse_id')->nullable();
            $table->unsignedBigInteger('sale_invoice_id');
            $table->unsignedBigInteger('customer_id');
            $table->string('draft_reference', 64)->nullable();
            $table->string('return_number', 64)->nullable();
            $table->date('return_date');
            $table->string('document_status', 32)->default('draft'); // draft, pending_approval, approved, posted, cancelled, reversed
            $table->string('physical_status', 32)->default('pending'); // pending, received, partial, no_physical_return
            $table->string('refund_status', 32)->default('unsettled'); // unsettled, pending_external, partially_settled, settled, failed
            $table->string('approval_status', 32)->default('not_required'); // not_required, pending, approved, rejected
            $table->string('approval_payload_hash', 64)->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->string('reason_code', 64)->default('customer_changed_mind');
            $table->text('reason_notes')->nullable();
            $table->boolean('is_without_physical_return')->default(false);

            $table->decimal('gross_return_amount', 18, 2)->default('0.00');
            $table->decimal('product_discount_reversed', 18, 2)->default('0.00');
            $table->decimal('invoice_discount_reversed', 18, 2)->default('0.00');
            $table->decimal('net_before_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('included_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('additional_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('total_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('total_return_entitlement', 18, 2)->default('0.00');

            $table->decimal('due_reduction_amount', 18, 2)->default('0.00');
            $table->decimal('cash_refund_amount', 18, 2)->default('0.00');
            $table->decimal('electronic_refund_amount', 18, 2)->default('0.00');
            $table->decimal('advance_restored_amount', 18, 2)->default('0.00');
            $table->decimal('new_advance_created_amount', 18, 2)->default('0.00');
            $table->decimal('other_obligation_adjusted_amount', 18, 2)->default('0.00');
            $table->decimal('exchange_credit_applied_amount', 18, 2)->default('0.00');
            $table->unsignedBigInteger('exchange_sale_invoice_id')->nullable();

            $table->decimal('restored_cost_total', 18, 6)->default('0.000000');
            $table->decimal('impaired_cost_total', 18, 6)->default('0.000000');
            $table->json('return_snapshot_json')->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsr_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('shop_id', 'gsr_shop_fk')->references('id')->on('shops')->nullOnDelete();
            $table->foreign('receiving_warehouse_id', 'gsr_wh_fk')->references('id')->on('warehouses')->nullOnDelete();
            $table->foreign('sale_invoice_id', 'gsr_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();
            $table->foreign('customer_id', 'gsr_cust_fk')->references('id')->on('grocery_customers')->cascadeOnDelete();
            $table->unique(['business_id', 'return_number'], 'gsr_biz_num_uq');
            $table->unique(['business_id', 'idempotency_key'], 'gsr_biz_idem_uq');
            $table->index(['business_id', 'sale_invoice_id', 'document_status'], 'gsr_inv_stat_idx');
            $table->index(['business_id', 'return_date', 'document_status'], 'gsr_date_stat_idx');
            });
        }

        if (! Schema::hasTable('grocery_sales_return_lines')) {
            Schema::create('grocery_sales_return_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sales_return_id');
            $table->unsignedBigInteger('sale_invoice_line_id');
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('variant_unit_id')->nullable();
            $table->decimal('return_quantity', 18, 6);
            $table->decimal('conversion_numerator', 18, 6)->default('1.000000');
            $table->decimal('conversion_denominator', 18, 6)->default('1.000000');
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('original_unit_price', 18, 6);
            $table->decimal('gross_return_amount', 18, 2);
            $table->decimal('product_discount_reversed', 18, 2)->default('0.00');
            $table->decimal('invoice_discount_reversed', 18, 2)->default('0.00');
            $table->decimal('net_before_tax_reversed', 18, 2);
            $table->decimal('included_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('additional_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('total_tax_reversed', 18, 2)->default('0.00');
            $table->decimal('net_return_entitlement', 18, 2);
            $table->decimal('restored_cost_total', 18, 6)->default('0.000000');
            $table->decimal('impaired_cost_total', 18, 6)->default('0.000000');
            $table->string('reason_code', 64)->nullable();
            $table->text('notes')->nullable();
            $table->json('line_snapshot_json')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsrl_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sales_return_id', 'gsrl_ret_fk')->references('id')->on('grocery_sales_returns')->cascadeOnDelete();
            $table->foreign('sale_invoice_line_id', 'gsrl_invl_fk')->references('id')->on('grocery_sale_invoice_lines')->cascadeOnDelete();
            $table->index(['business_id', 'sale_invoice_line_id'], 'gsrl_invl_idx');
            });
        }

        if (! Schema::hasTable('grocery_sales_return_line_conditions')) {
            Schema::create('grocery_sales_return_line_conditions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sales_return_id');
            $table->unsignedBigInteger('sales_return_line_id');
            $table->string('condition_type', 32); // saleable, damaged, expired, quarantined, inspection_required, no_physical_return
            $table->decimal('base_quantity', 18, 6);
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->unsignedBigInteger('stock_movement_id')->nullable();
            $table->unsignedBigInteger('restricted_stock_balance_id')->nullable();
            $table->decimal('restored_cost_amount', 18, 6)->default('0.000000');
            $table->decimal('impaired_cost_amount', 18, 6)->default('0.000000');
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsrlc_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sales_return_id', 'gsrlc_ret_fk')->references('id')->on('grocery_sales_returns')->cascadeOnDelete();
            $table->foreign('sales_return_line_id', 'gsrlc_line_fk')->references('id')->on('grocery_sales_return_lines')->cascadeOnDelete();
            });
        }

        if (! Schema::hasTable('grocery_sales_return_refunds')) {
            Schema::create('grocery_sales_return_refunds', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sales_return_id');
            $table->string('settlement_type', 32); // due_reduction, cash_refund, electronic_refund, advance_restoration, new_advance, other_obligation, exchange_credit
            $table->unsignedBigInteger('payment_method_id')->nullable();
            $table->unsignedBigInteger('financial_account_id')->nullable();
            $table->decimal('amount', 18, 2);
            $table->string('external_reference', 120)->nullable();
            $table->string('refund_status', 32)->default('confirmed'); // requested, pending, confirmed, failed, reconciled
            $table->unsignedBigInteger('financial_account_transaction_id')->nullable();
            $table->unsignedBigInteger('customer_advance_credit_id')->nullable();
            $table->unsignedBigInteger('customer_receivable_obligation_id')->nullable();
            $table->unsignedBigInteger('confirmed_by')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->string('failure_reason', 255)->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsrr_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sales_return_id', 'gsrr_ret_fk')->references('id')->on('grocery_sales_returns')->cascadeOnDelete();
            $table->unique(['business_id', 'idempotency_key'], 'gsrr_biz_idem_uq');
            });
        }

        if (! Schema::hasTable('grocery_sales_return_cost_allocations')) {
            Schema::create('grocery_sales_return_cost_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sales_return_id');
            $table->unsignedBigInteger('sales_return_line_id');
            $table->unsignedBigInteger('sale_invoice_cost_allocation_id')->nullable();
            $table->unsignedBigInteger('inventory_cost_layer_id')->nullable();
            $table->unsignedBigInteger('warehouse_id');
            $table->unsignedBigInteger('variant_id');
            $table->string('condition_type', 32);
            $table->string('valuation_method', 32);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('unit_cost', 18, 6);
            $table->decimal('restored_cost_amount', 18, 6)->default('0.000000');
            $table->decimal('impaired_cost_amount', 18, 6)->default('0.000000');
            $table->timestamps();

            $table->foreign('business_id', 'gsrca_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sales_return_id', 'gsrca_ret_fk')->references('id')->on('grocery_sales_returns')->cascadeOnDelete();
            $table->foreign('sales_return_line_id', 'gsrca_line_fk')->references('id')->on('grocery_sales_return_lines')->cascadeOnDelete();
            });
        }

        if (! Schema::hasTable('grocery_sales_return_audit_logs')) {
            Schema::create('grocery_sales_return_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sales_return_id');
            $table->string('event', 64);
            $table->string('previous_status', 32)->nullable();
            $table->string('new_status', 32)->nullable();
            $table->json('payload_json')->nullable();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('business_id', 'gsral_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sales_return_id', 'gsral_ret_fk')->references('id')->on('grocery_sales_returns')->cascadeOnDelete();
            });
        }

        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_sale_invoices', 'return_status')) {
                $table->string('return_status', 32)->default('none')->after('payment_status');
            }
            if (! Schema::hasColumn('grocery_sale_invoices', 'returned_total_amount')) {
                $table->decimal('returned_total_amount', 18, 2)->default('0.00')->after('return_status');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            $table->dropColumn(['return_status', 'returned_total_amount']);
        });
        Schema::dropIfExists('grocery_sales_return_audit_logs');
        Schema::dropIfExists('grocery_sales_return_cost_allocations');
        Schema::dropIfExists('grocery_sales_return_refunds');
        Schema::dropIfExists('grocery_sales_return_line_conditions');
        Schema::dropIfExists('grocery_sales_return_lines');
        Schema::dropIfExists('grocery_sales_returns');
        Schema::dropIfExists('grocery_restricted_stock_balances');
    }
};
