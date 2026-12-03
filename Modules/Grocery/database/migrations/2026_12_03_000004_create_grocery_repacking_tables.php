<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_repacking_templates', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('code', 50);
            $table->string('name', 150);
            $table->string('name_bn', 150)->nullable();
            $table->unsignedBigInteger('source_product_id')->index();
            $table->unsignedBigInteger('source_variant_id')->nullable()->index();
            $table->unsignedBigInteger('finished_product_id')->index();
            $table->unsignedBigInteger('finished_variant_id')->nullable()->index();
            $table->decimal('package_size', 16, 6)->default(1);
            $table->decimal('expected_output_qty', 16, 6)->default(1);
            $table->decimal('normal_waste_pct', 8, 4)->default(0);
            $table->boolean('requires_quality_check')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('version')->default(1);
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'grocery_repack_tpl_biz_code_unique');
        });

        Schema::create('grocery_repacking_orders', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->unsignedBigInteger('template_id')->nullable()->index();
            $table->unsignedInteger('template_version')->nullable();
            $table->string('repack_ref', 50);
            $table->string('status', 30)->default('draft'); // draft | pending_approval | approved | in_progress | posted | rejected | cancelled
            $table->string('quality_status', 30)->default('approved'); // pending_inspection | approved | quarantined | rejected
            $table->date('repack_date');
            $table->text('notes')->nullable();
            $table->decimal('total_source_content', 16, 6)->default(0);
            $table->decimal('total_finished_content', 16, 6)->default(0);
            $table->decimal('total_reusable_remainder', 16, 6)->default(0);
            $table->decimal('total_waste_content', 16, 6)->default(0);
            $table->decimal('total_source_cost', 16, 4)->default(0);
            $table->decimal('total_packaging_cost', 16, 4)->default(0);
            $table->decimal('total_processing_cost', 16, 4)->default(0);
            $table->decimal('total_waste_loss', 16, 4)->default(0);
            $table->decimal('total_finished_value', 16, 4)->default(0);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('rejected_by')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'repack_ref'], 'grocery_repack_orders_biz_ref_unique');
            $table->index(['business_id', 'status']);
            $table->index(['business_id', 'warehouse_id']);
            $table->index(['business_id', 'repack_date']);
        });

        Schema::create('grocery_repacking_source_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('repacking_order_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->decimal('quantity', 16, 6);
            $table->decimal('reusable_remainder', 16, 6)->default(0);
            $table->decimal('normal_waste', 16, 6)->default(0);
            $table->decimal('abnormal_waste', 16, 6)->default(0);
            $table->decimal('unit_cost', 16, 4)->default(0);
            $table->decimal('carrying_value', 16, 4)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('repacking_order_id')->references('id')->on('grocery_repacking_orders')->onDelete('cascade');
        });

        Schema::create('grocery_repacking_output_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('repacking_order_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('finished_batch_id')->nullable()->index();
            $table->decimal('package_size', 16, 6)->default(1);
            $table->decimal('expected_packets', 16, 6)->default(0);
            $table->decimal('actual_packets', 16, 6)->default(0);
            $table->decimal('total_content', 16, 6)->default(0);
            $table->date('expiry_date')->nullable();
            $table->decimal('allocated_carrying_value', 16, 4)->default(0);
            $table->decimal('unit_cost', 16, 4)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('repacking_order_id')->references('id')->on('grocery_repacking_orders')->onDelete('cascade');
        });

        Schema::create('grocery_repacking_packaging_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('repacking_order_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->decimal('required_quantity', 16, 6)->default(0);
            $table->decimal('consumed_quantity', 16, 6)->default(0);
            $table->decimal('wasted_quantity', 16, 6)->default(0);
            $table->decimal('unit_cost', 16, 4)->default(0);
            $table->decimal('carrying_value', 16, 4)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('repacking_order_id')->references('id')->on('grocery_repacking_orders')->onDelete('cascade');
        });

        Schema::create('grocery_repacking_cost_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('repacking_order_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('category', 60); // direct_labor | packaging_expense | weighing_sealing | other
            $table->string('description', 200);
            $table->decimal('amount', 16, 4)->default(0);
            $table->boolean('is_capitalized')->default(true);
            $table->string('reference', 100)->nullable();
            $table->timestamps();

            $table->foreign('repacking_order_id')->references('id')->on('grocery_repacking_orders')->onDelete('cascade');
        });

        Schema::create('grocery_repacking_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('repacking_order_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('action', 60);
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30)->nullable();
            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->unsignedBigInteger('performed_by')->nullable();
            $table->timestamp('performed_at')->useCurrent();

            $table->foreign('repacking_order_id')->references('id')->on('grocery_repacking_orders')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_repacking_audit_logs');
        Schema::dropIfExists('grocery_repacking_cost_lines');
        Schema::dropIfExists('grocery_repacking_packaging_lines');
        Schema::dropIfExists('grocery_repacking_output_lines');
        Schema::dropIfExists('grocery_repacking_source_lines');
        Schema::dropIfExists('grocery_repacking_orders');
        Schema::dropIfExists('grocery_repacking_templates');
    }
};
