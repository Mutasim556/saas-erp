<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('grocery_stock_adjustment_reasons', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->string('code', 50);
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->string('adjustment_type', 30)->default('both'); // increase, decrease, both, condition
            $table->boolean('requires_notes')->default(false);
            $table->boolean('requires_evidence')->default(false);
            $table->boolean('requires_approval')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'gsar_biz_code_uniq');
        });

        Schema::create('grocery_stock_adjustments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->string('adjustment_number', 50);
            $table->unsignedBigInteger('shop_id')->nullable();
            $table->unsignedBigInteger('warehouse_id');
            $table->date('adjustment_date');
            $table->string('adjustment_mode', 30)->default('delta'); // physical_count, delta, condition_reclass
            $table->foreignId('reason_id')->nullable()->constrained('grocery_stock_adjustment_reasons')->nullOnDelete();
            $table->string('reason_text', 255)->nullable();
            $table->text('notes')->nullable();
            $table->string('document_status', 30)->default('draft'); // draft, submitted, posted, cancelled, reversed
            $table->string('approval_status', 30)->default('not_submitted'); // not_submitted, pending_approval, approved, rejected
            $table->unsignedInteger('version')->default(1);
            $table->string('idempotency_key', 100)->nullable();
            $table->unsignedBigInteger('original_adjustment_id')->nullable();
            $table->unsignedBigInteger('transfer_discrepancy_id')->nullable();
            $table->decimal('total_positive_value', 18, 4)->default(0);
            $table->decimal('total_negative_value', 18, 4)->default(0);
            $table->decimal('net_value_change', 18, 4)->default(0);
            $table->unsignedBigInteger('requested_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('rejected_by')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('reversed_by')->nullable();
            $table->timestamp('reversed_at')->nullable();
            $table->unsignedBigInteger('cancelled_by')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->softDeletes();
            $table->timestamps();

            $table->unique(['business_id', 'adjustment_number'], 'gsa_biz_num_uniq');
            $table->unique(['business_id', 'idempotency_key'], 'gsa_biz_idem_uniq');
            $table->index(['business_id', 'document_status'], 'gsa_biz_doc_status_idx');
        });

        Schema::create('grocery_stock_adjustment_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_adjustment_id')->constrained('grocery_stock_adjustments')->cascadeOnDelete();
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('unit_id')->nullable();
            $table->decimal('conversion_factor', 18, 6)->default(1);
            $table->decimal('system_quantity_snapshot', 18, 6)->default(0);
            $table->timestamp('snapshot_taken_at')->nullable();
            $table->decimal('entered_physical_quantity', 18, 6)->nullable();
            $table->decimal('adjustment_quantity', 18, 6);
            $table->decimal('base_quantity', 18, 6);
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->string('condition_type', 30)->default('saleable'); // saleable, damaged, expired, quarantined
            $table->string('target_condition_type', 30)->nullable();
            $table->decimal('unit_cost', 18, 6)->default(0);
            $table->decimal('total_cost', 18, 4)->default(0);
            $table->string('valuation_method', 30)->default('fifo');
            $table->unsignedBigInteger('stock_movement_id')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['stock_adjustment_id', 'variant_id'], 'gsai_adj_var_idx');
        });

        Schema::create('grocery_stock_adjustment_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_adjustment_id')->constrained('grocery_stock_adjustments')->cascadeOnDelete();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 40);
            $table->json('metadata')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_adjustment_audit_logs');
        Schema::dropIfExists('grocery_stock_adjustment_items');
        Schema::dropIfExists('grocery_stock_adjustments');
        Schema::dropIfExists('grocery_stock_adjustment_reasons');
    }
};
