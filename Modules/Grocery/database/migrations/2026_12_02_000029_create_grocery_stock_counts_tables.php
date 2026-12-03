<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('grocery_stock_counts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->string('count_number', 50);
            $table->string('title', 180);
            $table->unsignedBigInteger('shop_id')->nullable();
            $table->unsignedBigInteger('warehouse_id');
            $table->string('count_method', 40)->default('full_warehouse'); // full_warehouse, cycle_count, category, brand, selected_products, batch_wise
            $table->string('movement_policy', 40)->default('movement_aware'); // controlled_freeze, movement_aware
            $table->boolean('is_blind')->default(false);
            $table->date('scheduled_date');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->string('document_status', 40)->default('draft');
            $table->unsignedInteger('version')->default(1);
            $table->unsignedBigInteger('stock_adjustment_id')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('cancelled_by')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'count_number'], 'gsc_biz_num_uniq');
            $table->index(['business_id', 'document_status'], 'gsc_biz_status_idx');
        });

        Schema::create('grocery_stock_count_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_count_id')->constrained('grocery_stock_counts')->cascadeOnDelete();
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->string('condition_type', 30)->default('saleable');
            $table->decimal('expected_quantity_snapshot', 18, 6)->default(0);
            $table->timestamp('snapshot_taken_at')->nullable();
            $table->decimal('counted_quantity', 18, 6)->nullable(); // NULL = uncounted, 0 = explicit zero
            $table->decimal('accepted_quantity', 18, 6)->nullable();
            $table->decimal('discrepancy_quantity', 18, 6)->nullable();
            $table->boolean('recount_required')->default(false);
            $table->unsignedBigInteger('counted_by')->nullable();
            $table->timestamp('counted_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['stock_count_id', 'variant_id'], 'gsci_cnt_var_idx');
        });

        Schema::create('grocery_stock_count_attempts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_count_item_id')->constrained('grocery_stock_count_items')->cascadeOnDelete();
            $table->unsignedInteger('attempt_number')->default(1);
            $table->string('attempt_type', 30)->default('initial'); // initial, recount
            $table->decimal('counted_quantity', 18, 6);
            $table->unsignedBigInteger('counted_by')->nullable();
            $table->timestamp('counted_at')->nullable();
            $table->string('reason', 255)->nullable();
            $table->boolean('is_accepted')->default(false);
            $table->timestamps();
        });

        Schema::create('grocery_stock_count_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_count_id')->constrained('grocery_stock_counts')->cascadeOnDelete();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 40);
            $table->json('metadata')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_count_audit_logs');
        Schema::dropIfExists('grocery_stock_count_attempts');
        Schema::dropIfExists('grocery_stock_count_items');
        Schema::dropIfExists('grocery_stock_counts');
    }
};
