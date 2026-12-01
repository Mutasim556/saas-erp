<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_shop_variant_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsvp_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->constrained('shops', 'id', 'gsvp_shop_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsvp_variant_fk')->cascadeOnDelete();
            $table->foreignId('variant_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gsvp_vu_fk')->nullOnDelete();
            $table->string('pricing_channel', 20)->default('retail');
            $table->string('pricing_mode', 30)->default('inherit');
            $table->foreignId('pricing_policy_id')->nullable()->constrained('grocery_pricing_policies', 'id', 'gsvp_policy_fk')->nullOnDelete();
            $table->decimal('manual_price', 18, 4)->nullable();
            $table->decimal('adjustment_amount', 18, 4)->nullable();
            $table->decimal('adjustment_percentage', 10, 4)->nullable();
            $table->string('cost_basis_scope', 20)->default('business');
            $table->decimal('minimum_quantity', 18, 6)->nullable();
            $table->decimal('minimum_selling_price', 18, 4)->nullable();
            $table->timestamp('effective_from')->useCurrent();
            $table->timestamp('effective_until')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gsvp_approved_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gsvp_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsvp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'shop_id', 'variant_id', 'pricing_channel', 'status'], 'gsvp_lookup_idx');
        });

        Schema::table('grocery_price_change_requests', function (Blueprint $table) {
            $table->foreignId('shop_id')->nullable()->after('business_id')->constrained('shops', 'id', 'gpcr_shop_fk')->cascadeOnDelete();
        });

        Schema::table('grocery_price_histories', function (Blueprint $table) {
            $table->foreignId('shop_id')->nullable()->after('business_id')->constrained('shops', 'id', 'gph_shop_fk')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('grocery_price_histories', function (Blueprint $table) {
            $table->dropForeign('gph_shop_fk');
            $table->dropColumn('shop_id');
        });

        Schema::table('grocery_price_change_requests', function (Blueprint $table) {
            $table->dropForeign('gpcr_shop_fk');
            $table->dropColumn('shop_id');
        });

        Schema::dropIfExists('grocery_shop_variant_prices');
    }
};
