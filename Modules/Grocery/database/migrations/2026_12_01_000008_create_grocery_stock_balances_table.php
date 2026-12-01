<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_stock_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsb_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsb_variant_fk')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses', 'id', 'gsb_warehouse_fk')->restrictOnDelete();
            $table->foreignId('base_unit_id')->constrained('grocery_units', 'id', 'gsb_base_unit_fk')->restrictOnDelete();
            $table->decimal('quantity_on_hand', 18, 6)->default(0);
            $table->foreignId('last_movement_id')->nullable()->constrained('grocery_stock_movements', 'id', 'gsb_last_mov_fk')->nullOnDelete();
            $table->timestamp('last_movement_at')->nullable();
            $table->unsignedBigInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'variant_id', 'warehouse_id'], 'gsb_biz_var_wh_unique');
            $table->index(['business_id', 'warehouse_id'], 'gsb_biz_wh_idx');
            $table->index(['business_id', 'variant_id'], 'gsb_biz_var_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_balances');
    }
};
