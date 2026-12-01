<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_expiry_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'ges_business_fk')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained('grocery_categories', 'id', 'ges_category_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('grocery_product_variants', 'id', 'ges_variant_fk')->cascadeOnDelete();
            $table->unsignedInteger('early_warning_days')->default(90);
            $table->unsignedInteger('near_expiry_days')->default(30);
            $table->unsignedInteger('critical_days')->default(7);
            $table->boolean('block_expiry_day_sales')->default(true);
            $table->unsignedInteger('min_remaining_shelf_life_days')->default(0);
            $table->string('default_allocation_strategy', 20)->default('fefo');
            $table->boolean('notifications_enabled')->default(true);
            $table->string('daily_check_time', 10)->default('08:00');
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'ges_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'category_id', 'variant_id'], 'ges_scope_unique');
        });

        Schema::create('grocery_expiry_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gen_business_fk')->cascadeOnDelete();
            $table->foreignId('recipient_id')->constrained('users', 'id', 'gen_recipient_fk')->cascadeOnDelete();
            $table->foreignId('batch_id')->constrained('grocery_batches', 'id', 'gen_batch_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gen_variant_fk')->cascadeOnDelete();
            $table->foreignId('warehouse_id')->nullable()->constrained('warehouses', 'id', 'gen_warehouse_fk')->nullOnDelete();
            $table->date('expiry_date')->nullable();
            $table->string('warning_stage', 30);
            $table->string('dedup_key', 180);
            $table->decimal('affected_quantity', 18, 6)->default('0.000000');
            $table->timestamp('evaluated_at');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'dedup_key'], 'gen_business_dedup_unique');
            $table->index(['business_id', 'recipient_id', 'read_at'], 'gen_recipient_read_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_expiry_notifications');
        Schema::dropIfExists('grocery_expiry_settings');
    }
};
