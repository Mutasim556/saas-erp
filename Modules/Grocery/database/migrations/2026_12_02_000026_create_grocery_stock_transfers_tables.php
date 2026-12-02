<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_stock_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->string('transfer_number', 40);
            $table->foreignId('source_shop_id')->nullable()->constrained('shops')->nullOnDelete();
            $table->foreignId('source_warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->foreignId('destination_shop_id')->nullable()->constrained('shops')->nullOnDelete();
            $table->foreignId('destination_warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->date('requested_date');
            $table->date('expected_dispatch_date')->nullable();
            $table->date('expected_arrival_date')->nullable();
            $table->string('transfer_reason', 255)->nullable();
            $table->text('notes')->nullable();
            $table->string('approval_status', 30)->default('draft');
            $table->string('document_status', 30)->default('draft');
            $table->unsignedInteger('version')->default(1);
            $table->decimal('estimated_total_cost', 18, 6)->default(0);
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('rejected_at')->nullable();
            $table->string('rejection_reason', 500)->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 500)->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'transfer_number'], 'grocery_trf_biz_num_uq');
            $table->index(['business_id', 'document_status', 'id'], 'grocery_trf_biz_status_idx');
            $table->index(['business_id', 'source_warehouse_id'], 'grocery_trf_src_wh_idx');
            $table->index(['business_id', 'destination_warehouse_id'], 'grocery_trf_dst_wh_idx');
        });

        Schema::create('grocery_stock_transfer_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('grocery_products')->restrictOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->restrictOnDelete();
            $table->unsignedBigInteger('sales_unit_id')->nullable();
            $table->decimal('conversion_numerator', 18, 6)->default(1);
            $table->decimal('conversion_denominator', 18, 6)->default(1);
            $table->decimal('conversion_factor', 18, 6)->default(1);
            $table->decimal('requested_quantity', 18, 6);
            $table->decimal('base_quantity', 18, 6);
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->decimal('provisional_unit_cost', 18, 6)->default(0);
            $table->decimal('provisional_total_cost', 18, 6)->default(0);
            $table->string('notes', 500)->nullable();
            $table->timestamps();

            $table->index(['stock_transfer_id', 'variant_id'], 'grocery_trf_items_trf_var_idx');
        });

        Schema::create('grocery_stock_transfer_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('event', 50);
            $table->json('metadata_json')->nullable();
            $table->timestamps();

            $table->index(['stock_transfer_id', 'id'], 'grocery_trf_audit_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_transfer_audit_logs');
        Schema::dropIfExists('grocery_stock_transfer_items');
        Schema::dropIfExists('grocery_stock_transfers');
    }
};
