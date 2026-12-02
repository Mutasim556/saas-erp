<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_pos_drafts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->nullable()->index();
            $table->unsignedBigInteger('cashier_user_id')->index();
            $table->unsignedBigInteger('customer_id')->nullable()->index();
            $table->string('workspace_key', 64)->default('default');
            $table->text('notes')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamp('last_synced_at')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'cashier_user_id', 'workspace_key'], 'grocery_pos_draft_unique_scope');
        });

        Schema::create('grocery_pos_draft_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pos_draft_id')->constrained('grocery_pos_drafts')->cascadeOnDelete();
            $table->string('draft_line_id', 64);
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id')->index();
            $table->unsignedBigInteger('variant_unit_id')->nullable();
            $table->string('barcode', 120)->nullable();
            $table->decimal('quantity', 18, 6);
            $table->decimal('numerator', 18, 6)->default(1);
            $table->decimal('denominator', 18, 6)->default(1);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('unit_price', 18, 6)->nullable();
            $table->string('price_source', 50)->nullable();
            $table->string('pricing_tier', 30)->nullable();
            $table->timestamp('price_resolved_at')->nullable();
            $table->string('notes', 500)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_pos_draft_items');
        Schema::dropIfExists('grocery_pos_drafts');
    }
};
