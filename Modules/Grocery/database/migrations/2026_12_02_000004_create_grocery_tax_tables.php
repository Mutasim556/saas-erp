<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_tax_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gtp_business_fk')->cascadeOnDelete();
            $table->string('code', 50);
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->string('classification', 30); // standard_taxable | reduced_rate | zero_rated | exempt | outside_scope
            $table->string('component_name', 60)->default('VAT');
            $table->string('calculation_method', 30)->default('percentage'); // percentage | fixed_amount | compound
            $table->string('price_inclusion_mode', 20)->default('exclusive'); // exclusive | inclusive
            $table->string('jurisdiction', 20)->default('BD');
            $table->string('official_reference', 255)->nullable();
            $table->boolean('requires_compliance_review')->default(false);
            $table->text('description')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gtp_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gtp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'gtp_business_code_unique');
            $table->index(['business_id', 'classification', 'status'], 'gtp_lookup_idx');
        });

        Schema::create('grocery_tax_rate_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gtrv_business_fk')->cascadeOnDelete();
            $table->foreignId('tax_profile_id')->constrained('grocery_tax_profiles', 'id', 'gtrv_profile_fk')->cascadeOnDelete();
            $table->decimal('rate', 8, 4)->default(0.0000);
            $table->decimal('fixed_amount', 18, 4)->nullable();
            $table->timestamp('effective_from')->useCurrent();
            $table->timestamp('effective_until')->nullable();
            $table->string('status', 20)->default('active'); // active | inactive | superseded
            $table->string('reason', 255)->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gtrv_approved_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gtrv_created_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'tax_profile_id', 'status'], 'gtrv_lookup_idx');
        });

        Schema::create('grocery_business_tax_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gbts_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gbts_shop_fk')->cascadeOnDelete();
            $table->boolean('is_vat_registered')->default(false);
            $table->string('bin_number', 60)->nullable();
            $table->string('legal_business_name', 160)->nullable();
            $table->string('default_inclusion_mode', 20)->default('exclusive');
            $table->foreignId('default_tax_profile_id')->nullable()->constrained('grocery_tax_profiles', 'id', 'gbts_default_profile_fk')->nullOnDelete();
            $table->string('rounding_mode', 30)->default('half_up_paisa');
            $table->boolean('display_tax_breakdown')->default(true);
            $table->boolean('require_tax_configured_for_sale')->default(false);
            $table->timestamp('effective_from')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gbts_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'shop_id'], 'gbts_business_shop_unique');
        });

        Schema::create('grocery_tax_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gtal_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gtal_shop_fk')->nullOnDelete();
            $table->foreignId('tax_profile_id')->nullable()->constrained('grocery_tax_profiles', 'id', 'gtal_profile_fk')->nullOnDelete();
            $table->string('action', 60);
            $table->json('previous_value')->nullable();
            $table->json('new_value')->nullable();
            $table->timestamp('effective_date')->nullable();
            $table->string('reason', 255)->nullable();
            $table->string('approval_status', 30)->default('approved');
            $table->foreignId('actor_id')->nullable()->constrained('users', 'id', 'gtal_actor_fk')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'tax_profile_id'], 'gtal_lookup_idx');
        });

        Schema::table('grocery_categories', function (Blueprint $table) {
            $table->foreignId('tax_profile_id')->nullable()->after('status')->constrained('grocery_tax_profiles', 'id', 'gc_tax_profile_fk')->nullOnDelete();
            $table->string('tax_inclusion_override', 20)->nullable()->after('tax_profile_id');
        });

        Schema::table('grocery_products', function (Blueprint $table) {
            $table->foreignId('tax_profile_id')->nullable()->after('status')->constrained('grocery_tax_profiles', 'id', 'gp_tax_profile_fk')->nullOnDelete();
            $table->string('tax_inclusion_override', 20)->nullable()->after('tax_profile_id');
        });

        Schema::table('grocery_product_variants', function (Blueprint $table) {
            $table->foreignId('tax_profile_id')->nullable()->after('status')->constrained('grocery_tax_profiles', 'id', 'gpv_tax_profile_fk')->nullOnDelete();
            $table->string('tax_inclusion_override', 20)->nullable()->after('tax_profile_id');
        });

        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->decimal('included_tax_total', 18, 4)->default(0)->after('discount_approval_id');
            $table->decimal('additional_tax_total', 18, 4)->default(0)->after('included_tax_total');
            $table->decimal('total_tax', 18, 4)->default(0)->after('additional_tax_total');
            $table->decimal('net_sales_excluding_tax', 18, 4)->default(0)->after('total_tax');
            $table->decimal('final_payable_total', 18, 4)->default(0)->after('net_sales_excluding_tax');
            $table->json('tax_summary_json')->nullable()->after('final_payable_total');
        });

        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->unsignedBigInteger('tax_profile_id')->nullable()->after('discount_approval_id');
            $table->unsignedBigInteger('tax_rate_version_id')->nullable()->after('tax_profile_id');
            $table->string('tax_classification', 30)->nullable()->after('tax_rate_version_id');
            $table->string('tax_inclusion_mode', 20)->nullable()->after('tax_classification');
            $table->decimal('tax_rate', 8, 4)->nullable()->after('tax_inclusion_mode');
            $table->decimal('taxable_base', 18, 4)->default(0)->after('tax_rate');
            $table->decimal('included_tax_amount', 18, 4)->default(0)->after('taxable_base');
            $table->decimal('additional_tax_amount', 18, 4)->default(0)->after('included_tax_amount');
            $table->decimal('net_sales_amount', 18, 4)->default(0)->after('additional_tax_amount');
            $table->decimal('final_payable_amount', 18, 4)->default(0)->after('net_sales_amount');
            $table->string('tax_status', 30)->default('unresolved')->after('final_payable_amount');
            $table->json('tax_snapshot_json')->nullable()->after('tax_status');
        });
    }

    public function down(): void
    {
        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->dropColumn([
                'tax_profile_id',
                'tax_rate_version_id',
                'tax_classification',
                'tax_inclusion_mode',
                'tax_rate',
                'taxable_base',
                'included_tax_amount',
                'additional_tax_amount',
                'net_sales_amount',
                'final_payable_amount',
                'tax_status',
                'tax_snapshot_json',
            ]);
        });

        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->dropColumn([
                'included_tax_total',
                'additional_tax_total',
                'total_tax',
                'net_sales_excluding_tax',
                'final_payable_total',
                'tax_summary_json',
            ]);
        });

        Schema::table('grocery_product_variants', function (Blueprint $table) {
            $table->dropForeign('gpv_tax_profile_fk');
            $table->dropColumn(['tax_profile_id', 'tax_inclusion_override']);
        });

        Schema::table('grocery_products', function (Blueprint $table) {
            $table->dropForeign('gp_tax_profile_fk');
            $table->dropColumn(['tax_profile_id', 'tax_inclusion_override']);
        });

        Schema::table('grocery_categories', function (Blueprint $table) {
            $table->dropForeign('gc_tax_profile_fk');
            $table->dropColumn(['tax_profile_id', 'tax_inclusion_override']);
        });

        Schema::dropIfExists('grocery_tax_audit_logs');
        Schema::dropIfExists('grocery_business_tax_settings');
        Schema::dropIfExists('grocery_tax_rate_versions');
        Schema::dropIfExists('grocery_tax_profiles');
    }
};
