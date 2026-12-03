<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_reorder_policies', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('warehouse_id')->nullable()->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->string('strategy', 40)->default('demand_based'); // fixed_threshold | min_max | demand_based | days_of_cover | manual
            $table->decimal('min_stock', 16, 6)->default(0);
            $table->decimal('max_stock', 16, 6)->default(0);
            $table->decimal('reorder_point', 16, 6)->default(0);
            $table->decimal('target_stock', 16, 6)->default(0);
            $table->decimal('safety_stock', 16, 6)->default(0);
            $table->unsignedInteger('lead_time_days')->default(3);
            $table->unsignedInteger('lookback_days')->default(30);
            $table->unsignedBigInteger('preferred_supplier_id')->nullable()->index();
            $table->decimal('min_order_qty', 16, 6)->default(1);
            $table->decimal('order_multiple', 16, 6)->default(1);
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('grocery_reorder_recommendations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('policy_id')->nullable()->index();
            $table->decimal('available_stock', 16, 6)->default(0);
            $table->decimal('incoming_stock', 16, 6)->default(0);
            $table->decimal('avg_daily_demand', 16, 6)->default(0);
            $table->decimal('days_of_cover', 12, 2)->nullable();
            $table->decimal('suggested_transfer_qty', 16, 6)->default(0);
            $table->decimal('suggested_purchase_qty', 16, 6)->default(0);
            $table->decimal('estimated_cost', 16, 2)->default(0);
            $table->string('priority', 30)->default('reorder'); // critical | urgent | low | incoming_covered | reorder | covered
            $table->string('status', 30)->default('pending'); // pending | planned | dismissed | snoozed
            $table->timestamp('evaluated_at')->useCurrent();
            $table->timestamps();
        });

        Schema::create('grocery_replenishment_plans', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->string('plan_ref', 50);
            $table->string('title', 180)->nullable();
            $table->string('status', 30)->default('draft'); // draft | pending_approval | approved | documents_generated | completed | rejected | cancelled
            $table->date('plan_date');
            $table->unsignedInteger('total_products')->default(0);
            $table->decimal('total_transfer_qty', 16, 6)->default(0);
            $table->decimal('total_purchase_qty', 16, 6)->default(0);
            $table->decimal('estimated_budget', 16, 2)->default(0);
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'plan_ref'], 'grocery_rp_biz_ref_unique');
        });

        Schema::create('grocery_replenishment_plan_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('plan_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('source_warehouse_id')->nullable()->index();
            $table->decimal('transfer_qty', 16, 6)->default(0);
            $table->unsignedBigInteger('supplier_id')->nullable()->index();
            $table->decimal('purchase_qty', 16, 6)->default(0);
            $table->decimal('estimated_unit_cost', 16, 2)->default(0);
            $table->decimal('estimated_line_cost', 16, 2)->default(0);
            $table->text('override_reason')->nullable();
            $table->timestamps();

            $table->foreign('plan_id')->references('id')->on('grocery_replenishment_plans')->onDelete('cascade');
        });

        Schema::create('grocery_reorder_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->unique();
            $table->string('default_strategy', 40)->default('demand_based');
            $table->unsignedInteger('default_lookback_days')->default(30);
            $table->unsignedInteger('default_lead_time_days')->default(3);
            $table->boolean('transfer_before_purchase')->default(true);
            $table->boolean('require_approval')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_reorder_settings');
        Schema::dropIfExists('grocery_replenishment_plan_items');
        Schema::dropIfExists('grocery_replenishment_plans');
        Schema::dropIfExists('grocery_reorder_recommendations');
        Schema::dropIfExists('grocery_reorder_policies');
    }
};
