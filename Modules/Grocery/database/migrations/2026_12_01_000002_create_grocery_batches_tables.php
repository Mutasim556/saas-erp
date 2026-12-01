<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('grocery_stock_movement_batch_allocations');
        Schema::dropIfExists('grocery_batch_stock_balances');
        Schema::dropIfExists('grocery_batches');

        Schema::create('grocery_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->restrictOnDelete();
            $table->string('batch_code', 50);
            $table->string('manufacturer_batch_number', 120)->nullable();
            $table->date('manufacturing_date')->nullable();
            $table->date('expiry_date')->nullable();
            $table->string('status', 20)->default('active');
            $table->text('block_reason')->nullable();
            $table->foreignId('blocked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('blocked_at')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'batch_code'], 'gb_business_code_unique');
            $table->index(['business_id', 'variant_id', 'status'], 'gb_business_variant_status_idx');
            $table->index(['business_id', 'manufacturer_batch_number'], 'gb_business_mfg_lot_idx');
            $table->index(['business_id', 'expiry_date'], 'gb_business_expiry_idx');
        });

        Schema::create('grocery_batch_stock_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('batch_id')->constrained('grocery_batches')->restrictOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->foreignId('base_unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('quantity_on_hand', 18, 6)->default('0.000000');
            $table->foreignId('last_movement_id')->nullable()->constrained('grocery_stock_movements')->nullOnDelete();
            $table->timestamp('last_movement_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'batch_id', 'warehouse_id'], 'gbsb_business_batch_wh_unique');
            $table->index(['business_id', 'variant_id', 'warehouse_id'], 'gbsb_business_variant_wh_idx');
        });

        Schema::create('grocery_stock_movement_batch_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsmba_business_fk')->cascadeOnDelete();
            $table->foreignId('stock_movement_id')->constrained('grocery_stock_movements', 'id', 'gsmba_movement_fk')->restrictOnDelete();
            $table->foreignId('batch_id')->constrained('grocery_batches', 'id', 'gsmba_batch_fk')->restrictOnDelete();
            $table->decimal('base_quantity', 18, 6);
            $table->foreignId('base_unit_id')->constrained('grocery_units', 'id', 'gsmba_unit_fk')->restrictOnDelete();
            $table->string('source_receipt_reference', 120)->nullable();
            $table->foreignId('original_allocation_id')->nullable()->constrained('grocery_stock_movement_batch_allocations', 'id', 'gsmba_orig_alloc_fk')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'stock_movement_id'], 'gsmba_business_movement_idx');
            $table->index(['business_id', 'batch_id'], 'gsmba_business_batch_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_movement_batch_allocations');
        Schema::dropIfExists('grocery_batch_stock_balances');
        Schema::dropIfExists('grocery_batches');
    }
};
