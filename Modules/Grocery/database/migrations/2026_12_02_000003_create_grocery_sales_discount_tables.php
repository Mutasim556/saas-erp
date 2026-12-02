<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_sales_discount_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsdp_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gsdp_shop_fk')->cascadeOnDelete();
            $table->string('name', 120)->default('Default POS Discount Policy');
            $table->boolean('enable_product_discount')->default(true);
            $table->boolean('enable_invoice_discount')->default(true);
            $table->decimal('max_cashier_product_pct', 8, 4)->default(5.0000);
            $table->decimal('max_cashier_product_fixed', 18, 4)->nullable();
            $table->decimal('max_cashier_invoice_pct', 8, 4)->default(5.0000);
            $table->decimal('max_cashier_invoice_fixed', 18, 4)->nullable();
            $table->decimal('max_combined_pct', 8, 4)->default(15.0000);
            $table->boolean('allow_100_percent_free_item')->default(false);
            $table->decimal('min_invoice_amount_for_discount', 18, 4)->default(0.0000);
            $table->boolean('require_reason')->default(false);
            $table->string('minimum_price_enforcement', 20)->default('strict'); // strict | warning
            $table->boolean('retail_discount_allowed')->default(true);
            $table->boolean('wholesale_discount_allowed')->default(true);
            $table->json('product_presets')->nullable();
            $table->json('invoice_presets')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gsdp_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsdp_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'shop_id', 'status'], 'gsdp_lookup_idx');
        });

        Schema::create('grocery_sales_discount_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsdr_business_fk')->cascadeOnDelete();
            $table->string('scope_type', 30); // product | variant | category | customer_group
            $table->unsignedBigInteger('scope_id');
            $table->boolean('is_excluded_from_product_discount')->default(false);
            $table->boolean('is_excluded_from_invoice_discount')->default(false);
            $table->decimal('max_discount_pct', 8, 4)->nullable();
            $table->decimal('max_discount_fixed', 18, 4)->nullable();
            $table->boolean('retail_allowed')->default(true);
            $table->boolean('wholesale_allowed')->default(true);
            $table->timestamp('effective_from')->nullable();
            $table->timestamp('effective_until')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'gsdr_created_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'scope_type', 'scope_id', 'status'], 'gsdr_scope_idx');
        });

        Schema::create('grocery_sales_discount_reasons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsdres_business_fk')->cascadeOnDelete();
            $table->string('code', 50);
            $table->string('label', 120);
            $table->string('label_bn', 120)->nullable();
            $table->boolean('requires_note')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'gsdres_business_code_unique');
        });

        Schema::create('grocery_pos_discount_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpda_business_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gpda_shop_fk')->nullOnDelete();
            $table->unsignedBigInteger('pos_draft_id')->nullable()->index();
            $table->unsignedInteger('draft_version')->default(0);
            $table->string('scope', 20); // line | invoice | combined
            $table->string('draft_line_id', 64)->nullable();
            $table->string('approved_discount_type', 20)->nullable();
            $table->decimal('approved_discount_value', 18, 6)->nullable();
            $table->decimal('approved_discount_amount', 18, 4)->nullable();
            $table->string('payload_hash', 64);
            $table->string('reason', 255);
            $table->string('status', 20)->default('approved'); // approved | invalidated
            $table->foreignId('requested_by')->nullable()->constrained('users', 'id', 'gpda_req_by_fk')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gpda_app_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();

            $table->index(['business_id', 'status'], 'gpda_business_status_idx');
        });

        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->string('invoice_discount_type', 20)->default('none')->after('pricing_mode'); // none | fixed | percentage
            $table->decimal('invoice_discount_input', 18, 6)->default(0)->after('invoice_discount_type');
            $table->decimal('invoice_discount_amount', 18, 4)->default(0)->after('invoice_discount_input');
            $table->unsignedBigInteger('invoice_discount_reason_id')->nullable()->after('invoice_discount_amount');
            $table->string('invoice_discount_reason', 120)->nullable()->after('invoice_discount_reason_id');
            $table->string('invoice_discount_note', 255)->nullable()->after('invoice_discount_reason');
            $table->unsignedBigInteger('discount_approval_id')->nullable()->after('invoice_discount_note');
        });

        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->string('line_discount_type', 20)->default('none')->after('minimum_selling_price'); // none | fixed | percentage
            $table->decimal('line_discount_input', 18, 6)->default(0)->after('line_discount_type');
            $table->decimal('line_discount_amount', 18, 4)->default(0)->after('line_discount_input');
            $table->unsignedBigInteger('line_discount_reason_id')->nullable()->after('line_discount_amount');
            $table->string('line_discount_reason', 120)->nullable()->after('line_discount_reason_id');
            $table->string('line_discount_note', 255)->nullable()->after('line_discount_reason');
            $table->decimal('net_before_invoice_discount', 18, 4)->default(0)->after('line_discount_note');
            $table->decimal('allocated_invoice_discount', 18, 4)->default(0)->after('net_before_invoice_discount');
            $table->decimal('final_line_amount', 18, 4)->default(0)->after('allocated_invoice_discount');
            $table->boolean('discount_excluded')->default(false)->after('final_line_amount');
            $table->unsignedBigInteger('discount_approval_id')->nullable()->after('discount_excluded');
        });
    }

    public function down(): void
    {
        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->dropColumn([
                'line_discount_type',
                'line_discount_input',
                'line_discount_amount',
                'line_discount_reason_id',
                'line_discount_reason',
                'line_discount_note',
                'net_before_invoice_discount',
                'allocated_invoice_discount',
                'final_line_amount',
                'discount_excluded',
                'discount_approval_id',
            ]);
        });

        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->dropColumn([
                'invoice_discount_type',
                'invoice_discount_input',
                'invoice_discount_amount',
                'invoice_discount_reason_id',
                'invoice_discount_reason',
                'invoice_discount_note',
                'discount_approval_id',
            ]);
        });

        Schema::dropIfExists('grocery_pos_discount_approvals');
        Schema::dropIfExists('grocery_sales_discount_reasons');
        Schema::dropIfExists('grocery_sales_discount_rules');
        Schema::dropIfExists('grocery_sales_discount_policies');
    }
};
