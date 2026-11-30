<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_product_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('grocery_products')->cascadeOnDelete();
            $table->foreignId('unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('numerator', 24, 8);
            $table->decimal('denominator', 24, 8)->default(1);
            $table->boolean('is_purchase_unit')->default(false);
            $table->boolean('is_sales_unit')->default(false);
            $table->boolean('is_default_purchase_unit')->default(false);
            $table->boolean('is_default_sales_unit')->default(false);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['product_id', 'unit_id'], 'gpu_product_unit_unique');
            $table->index(['business_id', 'product_id'], 'gpu_business_product_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_product_units');
    }
};
