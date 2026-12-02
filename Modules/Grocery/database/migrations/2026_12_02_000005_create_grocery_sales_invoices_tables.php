<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_sale_invoice_number_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsins_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gsins_shop_fk')->cascadeOnDelete();
            $table->string('draft_prefix', 20)->default('DFT');
            $table->string('invoice_prefix', 20)->default('INV');
            $table->boolean('include_shop_code')->default(false);
            $table->boolean('include_year')->default(false);
            $table->unsignedTinyInteger('sequence_padding')->default(6);
            $table->string('scope', 20)->default('business'); // business | shop
            $table->boolean('reset_yearly')->default(false);
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsins_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'shop_id'], 'gsins_business_shop_unique');
        });

        Schema::create('grocery_sale_invoice_sequences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsis_business_fk')->cascadeOnDelete();
            $table->unsignedBigInteger('shop_id')->default(0);
            $table->string('sequence_type', 20); // draft | final
            $table->unsignedSmallInteger('sequence_year')->default(0);
            $table->string('prefix_key', 60);
            $table->unsignedBigInteger('last_number')->default(0);
            $table->timestamps();

            $table->unique(['business_id', 'shop_id', 'sequence_type', 'sequence_year', 'prefix_key'], 'gsis_unique_counter');
        });

        Schema::create('grocery_sale_invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsi_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gsi_shop_fk')->nullOnDelete();
            $table->foreignId('warehouse_id')->nullable()->constrained('warehouses', 'id', 'gsi_warehouse_fk')->nullOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('grocery_customers', 'id', 'gsi_customer_fk')->nullOnDelete();
            $table->foreignId('cashier_user_id')->nullable()->constrained('users', 'id', 'gsi_cashier_fk')->nullOnDelete();
            $table->unsignedBigInteger('pos_draft_id')->nullable()->index();
            $table->string('draft_reference', 60);
            $table->string('invoice_number', 60)->nullable();
            $table->string('invoice_barcode', 80)->nullable();
            $table->timestamp('invoice_date')->useCurrent();
            $table->string('pricing_mode', 20)->default('automatic');
            $table->string('currency', 10)->default('BDT');
            $table->decimal('gross_subtotal', 18, 4)->default(0);
            $table->decimal('product_discount_total', 18, 4)->default(0);
            $table->string('invoice_discount_type', 20)->default('none');
            $table->decimal('invoice_discount_input', 18, 6)->default(0);
            $table->decimal('invoice_discount_amount', 18, 4)->default(0);
            $table->string('invoice_discount_reason', 120)->nullable();
            $table->decimal('discounted_subtotal', 18, 4)->default(0);
            $table->decimal('net_sales_excluding_tax', 18, 4)->default(0);
            $table->decimal('included_tax_total', 18, 4)->default(0);
            $table->decimal('additional_tax_total', 18, 4)->default(0);
            $table->decimal('total_tax', 18, 4)->default(0);
            $table->decimal('final_total', 18, 4)->default(0);
            $table->string('document_status', 30)->default('draft'); // draft | validated_draft | cancelled_draft | posted | cancelled | returned
            $table->string('payment_status', 30)->default('not_applicable'); // not_applicable | unpaid | partial | paid
            $table->string('return_status', 30)->default('none'); // none | partial | full
            $table->json('customer_snapshot_json')->nullable();
            $table->json('tax_summary_json')->nullable();
            $table->json('validation_errors_json')->nullable();
            $table->text('notes')->nullable();
            $table->string('cancellation_reason', 255)->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users', 'id', 'gsi_cancelled_by_fk')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('posted_by')->nullable()->constrained('users', 'id', 'gsi_posted_by_fk')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gsi_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsi_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'draft_reference'], 'gsi_business_draft_ref_unique');
            $table->unique(['business_id', 'invoice_number'], 'gsi_business_inv_num_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gsi_business_idempotency_unique');
            $table->index(['business_id', 'document_status', 'invoice_date'], 'gsi_list_idx');
            $table->index(['business_id', 'invoice_barcode'], 'gsi_barcode_idx');
        });

        Schema::create('grocery_sale_invoice_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsil_business_fk')->cascadeOnDelete();
            $table->foreignId('sale_invoice_id')->constrained('grocery_sale_invoices', 'id', 'gsil_invoice_fk')->cascadeOnDelete();
            $table->string('draft_line_id', 64);
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id')->index();
            $table->unsignedBigInteger('variant_unit_id')->nullable();
            $table->string('product_name_snapshot', 200);
            $table->string('product_name_bn_snapshot', 200)->nullable();
            $table->string('variant_name_snapshot', 200)->nullable();
            $table->string('sku_snapshot', 100)->nullable();
            $table->string('barcode', 120)->nullable();
            $table->string('unit_name_snapshot', 40)->default('pcs');
            $table->string('base_unit_name_snapshot', 40)->default('pcs');
            $table->decimal('quantity', 18, 6);
            $table->decimal('conversion_numerator', 18, 6)->default(1);
            $table->decimal('conversion_denominator', 18, 6)->default(1);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('unit_price', 18, 6)->default(0);
            $table->decimal('original_unit_price', 18, 6)->default(0);
            $table->boolean('is_price_overridden')->default(false);
            $table->string('override_reason', 255)->nullable();
            $table->string('pricing_tier', 30)->default('retail');
            $table->string('price_source', 50)->nullable();
            $table->unsignedBigInteger('pricing_policy_id')->nullable();
            $table->decimal('gross_line_amount', 18, 4)->default(0);
            $table->string('line_discount_type', 20)->default('none');
            $table->decimal('line_discount_input', 18, 6)->default(0);
            $table->decimal('line_discount_amount', 18, 4)->default(0);
            $table->decimal('allocated_invoice_discount', 18, 4)->default(0);
            $table->decimal('net_before_invoice_discount', 18, 4)->default(0);
            $table->decimal('final_line_amount', 18, 4)->default(0);
            $table->string('line_discount_reason', 120)->nullable();
            $table->unsignedBigInteger('discount_approval_id')->nullable();
            $table->unsignedBigInteger('tax_profile_id')->nullable();
            $table->unsignedBigInteger('tax_rate_version_id')->nullable();
            $table->string('tax_classification', 30)->nullable();
            $table->string('tax_inclusion_mode', 20)->nullable();
            $table->decimal('tax_rate', 8, 4)->nullable();
            $table->decimal('taxable_base', 18, 4)->default(0);
            $table->decimal('included_tax_amount', 18, 4)->default(0);
            $table->decimal('additional_tax_amount', 18, 4)->default(0);
            $table->decimal('net_sales_amount', 18, 4)->default(0);
            $table->decimal('final_payable_amount', 18, 4)->default(0);
            $table->json('tax_snapshot_json')->nullable();
            $table->string('notes', 500)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('grocery_sale_invoice_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsial_business_fk')->cascadeOnDelete();
            $table->foreignId('sale_invoice_id')->constrained('grocery_sale_invoices', 'id', 'gsial_invoice_fk')->cascadeOnDelete();
            $table->string('event', 60);
            $table->string('previous_status', 30)->nullable();
            $table->string('new_status', 30)->nullable();
            $table->json('metadata')->nullable();
            $table->string('reason', 255)->nullable();
            $table->foreignId('actor_id')->nullable()->constrained('users', 'id', 'gsial_actor_fk')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'sale_invoice_id'], 'gsial_lookup_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_sale_invoice_audit_logs');
        Schema::dropIfExists('grocery_sale_invoice_lines');
        Schema::dropIfExists('grocery_sale_invoices');
        Schema::dropIfExists('grocery_sale_invoice_sequences');
        Schema::dropIfExists('grocery_sale_invoice_number_settings');
    }
};
