<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_supplier_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gst_business_fk')->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->string('status', 20)->default('active');
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'gst_business_code_unique');
        });

        Schema::create('grocery_suppliers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsup_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_type_id')->nullable()->constrained('grocery_supplier_types', 'id', 'gsup_type_fk')->nullOnDelete();
            $table->string('supplier_code', 50);
            $table->string('name', 180);
            $table->string('name_bn', 180)->nullable();
            $table->string('legal_business_name', 180)->nullable();
            $table->string('primary_phone', 40)->nullable();
            $table->string('alternative_phone', 40)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('website', 180)->nullable();
            $table->string('trade_license_number', 100)->nullable();
            $table->string('bin_number', 100)->nullable();
            $table->string('tin_number', 100)->nullable();
            $table->string('payment_terms_type', 30)->default('cash');
            $table->unsignedInteger('credit_period_days')->nullable();
            $table->decimal('credit_limit', 18, 6)->nullable();
            $table->unsignedInteger('default_lead_time_days')->nullable();
            $table->boolean('is_preferred')->default(false);
            $table->string('status', 20)->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gsup_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gsup_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'supplier_code'], 'gsup_business_code_unique');
            $table->index(['business_id', 'status'], 'gsup_business_status_idx');
        });

        Schema::create('grocery_supplier_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsc_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsc_supplier_fk')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('designation', 100)->nullable();
            $table->string('mobile', 40);
            $table->string('email', 150)->nullable();
            $table->boolean('is_primary')->default(false);
            $table->string('status', 20)->default('active');
            $table->timestamps();
        });

        Schema::create('grocery_supplier_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsa_addr_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsa_addr_supplier_fk')->cascadeOnDelete();
            $table->string('address_type', 40)->default('registered_office');
            $table->string('division', 80)->nullable();
            $table->string('district', 80)->nullable();
            $table->string('upazila', 80)->nullable();
            $table->string('area', 120)->nullable();
            $table->string('postal_code', 20)->nullable();
            $table->text('address_line');
            $table->timestamps();
        });

        Schema::create('grocery_supplier_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsp_prod_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsp_prod_supplier_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gsp_prod_variant_fk')->cascadeOnDelete();
            $table->string('supplier_product_code', 100)->nullable();
            $table->foreignId('preferred_purchase_unit_id')->nullable()->constrained('grocery_variant_units', 'id', 'gsp_prod_unit_fk')->nullOnDelete();
            $table->decimal('minimum_order_quantity', 18, 6)->nullable();
            $table->decimal('order_multiple', 18, 6)->nullable();
            $table->unsignedInteger('lead_time_days')->nullable();
            $table->boolean('is_preferred')->default(false);
            $table->string('status', 20)->default('active');
            $table->timestamps();

            $table->unique(['business_id', 'supplier_id', 'variant_id'], 'gsp_prod_unique');
        });

        Schema::create('grocery_supplier_return_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsrp_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsrp_supplier_fk')->cascadeOnDelete();
            $table->boolean('accepts_damaged')->default(false);
            $table->boolean('accepts_defective')->default(false);
            $table->boolean('accepts_expired')->default(false);
            $table->boolean('accepts_near_expiry')->default(false);
            $table->unsignedInteger('near_expiry_days')->nullable();
            $table->boolean('supports_replacement')->default(false);
            $table->boolean('supports_refund')->default(false);
            $table->boolean('supports_credit_note')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['supplier_id'], 'gsrp_supplier_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_supplier_return_policies');
        Schema::dropIfExists('grocery_supplier_products');
        Schema::dropIfExists('grocery_supplier_addresses');
        Schema::dropIfExists('grocery_supplier_contacts');
        Schema::dropIfExists('grocery_suppliers');
        Schema::dropIfExists('grocery_supplier_types');
    }
};
