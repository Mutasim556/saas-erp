<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('grocery_stock_alerts');
        Schema::dropIfExists('grocery_stock_policies');

        Schema::create('grocery_stock_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsp_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsp_variant_fk')->cascadeOnDelete();
            $table->string('scope_type', 20)->default('business'); // business | shop | warehouse
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gsp_shop_fk')->cascadeOnDelete();
            $table->foreignId('warehouse_id')->nullable()->constrained('warehouses', 'id', 'gsp_warehouse_fk')->cascadeOnDelete();
            $table->decimal('safety_stock', 18, 6)->nullable();
            $table->decimal('minimum_stock', 18, 6)->nullable();
            $table->decimal('reorder_point', 18, 6)->nullable();
            $table->decimal('target_stock', 18, 6)->nullable();
            $table->decimal('maximum_stock', 18, 6)->nullable();
            $table->decimal('minimum_order_quantity', 18, 6)->nullable();
            $table->decimal('order_multiple', 18, 6)->nullable();
            $table->foreignId('preferred_purchase_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gsp_pref_unit_fk')->nullOnDelete();
            $table->unsignedInteger('lead_time_days')->default(0);
            $table->boolean('monitoring_enabled')->default(true);
            $table->boolean('notification_enabled')->default(true);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->constrained('users', 'id', 'gsp_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'variant_id', 'scope_type'], 'gsp_business_variant_scope_idx');
            $table->index(['business_id', 'warehouse_id'], 'gsp_business_warehouse_idx');
        });

        Schema::create('grocery_stock_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsa_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsa_variant_fk')->cascadeOnDelete();
            $table->foreignId('stock_policy_id')->constrained('grocery_stock_policies', 'id', 'gsa_policy_fk')->cascadeOnDelete();
            $table->string('monitoring_scope_type', 20);
            $table->unsignedBigInteger('monitoring_scope_id');
            $table->string('severity', 30);
            $table->string('alert_type', 40);
            $table->decimal('monitored_quantity', 18, 6);
            $table->decimal('applicable_threshold', 18, 6);
            $table->decimal('recommended_quantity', 18, 6)->default('0.000000');
            $table->string('status', 20)->default('active'); // active | acknowledged | resolved
            $table->dateTime('first_detected_at');
            $table->dateTime('last_evaluated_at');
            $table->foreignId('acknowledged_by')->nullable()->constrained('users', 'id', 'gsa_ack_by_fk')->nullOnDelete();
            $table->timestamp('acknowledged_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->string('resolution_reason', 120)->nullable();
            $table->timestamps();

            $table->index(['business_id', 'status', 'severity'], 'gsa_business_status_sev_idx');
            $table->index(['business_id', 'variant_id', 'stock_policy_id', 'status'], 'gsa_dedup_lookup_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_stock_alerts');
        Schema::dropIfExists('grocery_stock_policies');
    }
};
