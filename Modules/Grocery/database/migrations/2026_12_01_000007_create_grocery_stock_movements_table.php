<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsm_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsm_variant_fk')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses', 'id', 'gsm_warehouse_fk')->restrictOnDelete();
            $table->string('movement_type', 30);
            $table->string('direction', 10);
            $table->decimal('quantity', 18, 6);
            $table->foreignId('unit_id')->constrained('grocery_units', 'id', 'gsm_unit_fk')->restrictOnDelete();
            $table->decimal('conversion_numerator', 24, 8);
            $table->decimal('conversion_denominator', 24, 8)->default(1);
            $table->foreignId('base_unit_id')->constrained('grocery_units', 'id', 'gsm_base_unit_fk')->restrictOnDelete();
            $table->decimal('base_quantity', 18, 6);
            $table->string('movement_group_id', 36)->nullable();
            $table->string('source_type', 60);
            $table->unsignedBigInteger('source_id');
            $table->unsignedBigInteger('source_line_id')->nullable();
            $table->foreignId('reversal_of_id')->nullable()->constrained('grocery_stock_movements', 'id', 'gsm_reversal_fk')->restrictOnDelete();
            $table->string('idempotency_key', 120);
            $table->timestamp('occurred_at')->useCurrent();
            $table->timestamp('posted_at')->useCurrent();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gsm_created_by_fk')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'idempotency_key'], 'gsm_business_idempotency_unique');
            $table->index(['business_id', 'variant_id', 'occurred_at'], 'gsm_biz_var_occ_idx');
            $table->index(['business_id', 'warehouse_id', 'occurred_at'], 'gsm_biz_wh_occ_idx');
            $table->index(['business_id', 'movement_type', 'occurred_at'], 'gsm_biz_type_occ_idx');
            $table->index(['business_id', 'source_type', 'source_id'], 'gsm_biz_src_idx');
            $table->index(['business_id', 'movement_group_id'], 'gsm_biz_group_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_movements');
    }
};
