<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_opening_stocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->string('reference_number', 50);
            $table->date('opening_date');
            $table->string('status', 20)->default('draft');
            $table->text('notes')->nullable();
            $table->uuid('movement_group_id')->nullable()->index();
            $table->string('idempotency_key', 120)->nullable();
            $table->text('reversal_reason')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('posted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('reversed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reversed_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'reference_number'], 'gos_business_ref_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gos_business_idempotency_unique');
            $table->index(['business_id', 'status', 'opening_date'], 'gos_business_status_date_idx');
            $table->index(['business_id', 'warehouse_id'], 'gos_business_warehouse_idx');
        });

        Schema::create('grocery_opening_stock_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('opening_stock_id')->constrained('grocery_opening_stocks')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->restrictOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units')->nullOnDelete();
            $table->decimal('quantity', 18, 6);
            $table->decimal('conversion_numerator', 18, 6)->default('1.000000');
            $table->decimal('conversion_denominator', 18, 6)->default('1.000000');
            $table->foreignId('base_unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('opening_unit_cost', 18, 6)->nullable();
            $table->decimal('opening_base_unit_cost', 18, 6)->nullable();
            $table->decimal('opening_total_cost', 18, 6)->nullable();
            $table->foreignId('stock_movement_id')->nullable()->constrained('grocery_stock_movements')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['opening_stock_id', 'variant_id'], 'gosi_doc_variant_unique');
            $table->index(['business_id', 'variant_id'], 'gosi_business_variant_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_opening_stock_items');
        Schema::dropIfExists('grocery_opening_stocks');
    }
};
