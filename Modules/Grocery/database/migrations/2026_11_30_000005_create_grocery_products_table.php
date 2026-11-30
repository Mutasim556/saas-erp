<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('grocery_categories')->restrictOnDelete();
            $table->foreignId('subcategory_id')->nullable()->constrained('grocery_categories')->nullOnDelete();
            $table->foreignId('brand_id')->nullable()->constrained('grocery_brands')->nullOnDelete();
            $table->string('name', 180);
            $table->string('name_bn', 180)->nullable();
            $table->string('code', 40);
            $table->string('slug', 200);
            $table->string('product_type', 20)->default('packaged');
            $table->foreignId('base_unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('net_content_quantity', 18, 6)->nullable();
            $table->foreignId('net_content_unit_id')->nullable()->constrained('grocery_units')->nullOnDelete();
            $table->boolean('track_batches')->default(false);
            $table->boolean('track_expiry')->default(false);
            $table->string('image')->nullable();
            $table->text('description')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'gp_business_code_unique');
            $table->unique(['business_id', 'slug'], 'gp_business_slug_unique');
            $table->index(['business_id', 'status'], 'gp_business_status_idx');
            $table->index(['business_id', 'product_type'], 'gp_business_type_idx');
            $table->index(['business_id', 'category_id'], 'gp_business_category_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_products');
    }
};
