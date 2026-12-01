<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_pricing_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpp_business_fk')->cascadeOnDelete();
            $table->string('name', 120);
            $table->text('description')->nullable();
            $table->string('pricing_method', 30)->default('manual');
            $table->string('cost_basis', 30)->default('weighted_average');
            $table->decimal('markup_percentage', 10, 4)->nullable();
            $table->decimal('margin_percentage', 10, 4)->nullable();
            $table->decimal('fixed_profit_amount', 18, 4)->nullable();
            $table->string('rounding_method', 30)->default('none');
            $table->string('update_mode', 30)->default('manual_approval');
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gpp_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gpp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'status'], 'gpp_business_status_idx');
        });

        Schema::create('grocery_variant_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gvp_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gvp_variant_fk')->cascadeOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gvp_vu_fk')->nullOnDelete();
            $table->string('pricing_channel', 20)->default('retail');
            $table->foreignId('pricing_policy_id')->nullable()->constrained('grocery_pricing_policies', 'id', 'gvp_policy_fk')->nullOnDelete();
            $table->decimal('approved_selling_price', 18, 4);
            $table->decimal('minimum_quantity', 18, 6)->nullable();
            $table->timestamp('effective_from')->useCurrent();
            $table->timestamp('effective_until')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gvp_approved_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gvp_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gvp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'variant_id', 'pricing_channel', 'status'], 'gvp_lookup_idx');
        });

        Schema::create('grocery_price_change_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpcr_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gpcr_variant_fk')->cascadeOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gpcr_vu_fk')->nullOnDelete();
            $table->string('pricing_channel', 20)->default('retail');
            $table->decimal('current_selling_price', 18, 4)->nullable();
            $table->decimal('proposed_selling_price', 18, 4);
            $table->foreignId('pricing_policy_id')->nullable()->constrained('grocery_pricing_policies', 'id', 'gpcr_policy_fk')->nullOnDelete();
            $table->decimal('cost_basis_snapshot', 18, 4)->nullable();
            $table->string('trigger_source', 40)->default('manual');
            $table->string('status', 20)->default('pending');
            $table->foreignId('requested_by')->nullable()->constrained('users', 'id', 'gpcr_req_by_fk')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users', 'id', 'gpcr_rev_by_fk')->nullOnDelete();
            $table->string('decision_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['business_id', 'status'], 'gpcr_business_status_idx');
        });

        Schema::create('grocery_price_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gph_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gph_variant_fk')->cascadeOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gph_vu_fk')->nullOnDelete();
            $table->string('pricing_channel', 20)->default('retail');
            $table->decimal('previous_price', 18, 4)->nullable();
            $table->decimal('new_price', 18, 4);
            $table->decimal('cost_basis_snapshot', 18, 4)->nullable();
            $table->string('pricing_method', 30)->default('manual');
            $table->timestamp('effective_date')->useCurrent();
            $table->string('reason', 255)->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users', 'id', 'gph_changed_by_fk')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'variant_id'], 'gph_business_variant_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_price_histories');
        Schema::dropIfExists('grocery_price_change_requests');
        Schema::dropIfExists('grocery_variant_prices');
        Schema::dropIfExists('grocery_pricing_policies');
    }
};
