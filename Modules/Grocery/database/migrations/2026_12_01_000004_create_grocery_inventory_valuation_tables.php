<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_inventory_costing_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gics_business_fk')->cascadeOnDelete();
            $table->string('costing_method', 30)->default('weighted_average');
            $table->string('valuation_pool', 30)->default('warehouse');
            $table->string('missing_cost_policy', 30)->default('block_outgoing');
            $table->date('effective_date')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gics_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id'], 'gics_business_unique');
        });

        Schema::create('grocery_inventory_cost_layers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gicl_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gicl_variant_fk')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses', 'id', 'gicl_warehouse_fk')->restrictOnDelete();
            $table->foreignId('stock_movement_id')->constrained('grocery_stock_movements', 'id', 'gicl_movement_fk')->restrictOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained('grocery_batches', 'id', 'gicl_batch_fk')->nullOnDelete();
            $table->string('source_type', 60)->nullable();
            $table->unsignedBigInteger('source_id')->nullable();
            $table->decimal('original_quantity', 18, 6);
            $table->decimal('remaining_quantity', 18, 6);
            $table->decimal('unit_cost', 18, 6)->nullable();
            $table->decimal('original_value', 18, 6)->nullable();
            $table->decimal('remaining_value', 18, 6)->nullable();
            $table->boolean('is_cost_known')->default(true);
            $table->timestamp('acquired_at');
            $table->timestamps();

            $table->index(['business_id', 'variant_id', 'warehouse_id', 'remaining_quantity'], 'gicl_fifo_lookup_idx');
        });

        Schema::create('grocery_inventory_valuation_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'givm_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'givm_variant_fk')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses', 'id', 'givm_warehouse_fk')->restrictOnDelete();
            $table->foreignId('stock_movement_id')->constrained('grocery_stock_movements', 'id', 'givm_movement_fk')->restrictOnDelete();
            $table->string('costing_method', 30);
            $table->string('direction', 10);
            $table->decimal('quantity', 18, 6);
            $table->decimal('unit_cost', 18, 6)->nullable();
            $table->decimal('value_change', 18, 6)->nullable();
            $table->boolean('is_cost_known')->default(true);
            $table->string('idempotency_key', 140);
            $table->foreignId('created_by')->constrained('users', 'id', 'givm_created_by_fk')->restrictOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'idempotency_key'], 'givm_business_idempotency_unique');
            $table->index(['business_id', 'variant_id', 'warehouse_id'], 'givm_pool_idx');
        });

        Schema::create('grocery_inventory_valuation_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'givb_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'givb_variant_fk')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses', 'id', 'givb_warehouse_fk')->restrictOnDelete();
            $table->string('costing_method', 30)->default('weighted_average');
            $table->decimal('valued_quantity', 18, 6)->default('0.000000');
            $table->decimal('known_inventory_value', 18, 6)->default('0.000000');
            $table->decimal('unresolved_cost_quantity', 18, 6)->default('0.000000');
            $table->string('cost_completeness_status', 30)->default('fully_valued');
            $table->foreignId('last_valuation_movement_id')->nullable()->constrained('grocery_inventory_valuation_movements', 'id', 'givb_last_mov_fk')->nullOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'variant_id', 'warehouse_id'], 'givb_pool_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_inventory_valuation_balances');
        Schema::dropIfExists('grocery_inventory_valuation_movements');
        Schema::dropIfExists('grocery_inventory_cost_layers');
        Schema::dropIfExists('grocery_inventory_costing_settings');
    }
};
