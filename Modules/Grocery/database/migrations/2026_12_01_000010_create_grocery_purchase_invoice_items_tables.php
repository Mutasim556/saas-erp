<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_purchase_invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpii_business_fk')->cascadeOnDelete();
            $table->foreignId('purchase_invoice_id')->constrained('grocery_purchase_invoices', 'id', 'gpii_invoice_fk')->cascadeOnDelete();
            $table->unsignedInteger('line_number');
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gpii_variant_fk')->restrictOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gpii_var_unit_fk')->nullOnDelete();
            $table->decimal('quantity', 18, 6);
            $table->foreignId('purchase_unit_id')->constrained('grocery_units', 'id', 'gpii_pur_unit_fk')->restrictOnDelete();
            $table->foreignId('base_unit_id')->constrained('grocery_units', 'id', 'gpii_base_unit_fk')->restrictOnDelete();
            $table->decimal('conversion_numerator', 18, 6)->default('1.000000');
            $table->decimal('conversion_denominator', 18, 6)->default('1.000000');
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('unit_purchase_price', 18, 6)->nullable();
            $table->decimal('gross_line_amount', 18, 6)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gpii_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gpii_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'purchase_invoice_id', 'line_number'], 'gpii_inv_line_idx');
        });

        Schema::create('grocery_purchase_invoice_batch_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpiba_business_fk')->cascadeOnDelete();
            $table->foreignId('purchase_invoice_item_id')->constrained('grocery_purchase_invoice_items', 'id', 'gpiba_item_fk')->cascadeOnDelete();
            $table->foreignId('existing_batch_id')->nullable()->constrained('grocery_batches', 'id', 'gpiba_batch_fk')->nullOnDelete();
            $table->string('manufacturer_batch_number', 120)->nullable();
            $table->date('manufacturing_date')->nullable();
            $table->date('expiry_date')->nullable();
            $table->decimal('allocated_base_quantity', 18, 6);
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_purchase_invoice_batch_allocations');
        Schema::dropIfExists('grocery_purchase_invoice_items');
    }
};
