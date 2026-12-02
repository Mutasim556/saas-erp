<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_customers', function (Blueprint $table) {
            $table->dropUnique('gcus_business_phone_unique');
            $table->index(['business_id', 'primary_phone'], 'gcus_business_phone_idx');

            $table->string('identity_type', 20)->default('individual')->after('customer_code');
            $table->string('legal_organization_name', 200)->nullable()->after('name_bn');
            $table->string('website', 255)->nullable()->after('email');
            $table->string('primary_contact_person', 150)->nullable()->after('website');
            $table->string('image_path', 255)->nullable()->after('primary_contact_person');
            $table->foreignId('registration_shop_id')->nullable()->after('image_path')->constrained('shops', 'id', 'gcus_reg_shop_fk')->nullOnDelete();
            $table->foreignId('preferred_shop_id')->nullable()->after('registration_shop_id')->constrained('shops', 'id', 'gcus_pref_shop_fk')->nullOnDelete();
            $table->string('preferred_language', 10)->default('en')->after('preferred_shop_id');
            $table->string('pricing_preference', 20)->default('retail')->after('preferred_language');
            $table->boolean('credit_eligibility_requested')->default(false)->after('allow_credit');
        });

        Schema::create('grocery_customer_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcc_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcc_customer_fk')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('designation', 100)->nullable();
            $table->string('mobile', 40);
            $table->string('email', 150)->nullable();
            $table->boolean('is_primary')->default(false);
            $table->string('status', 20)->default('active');
            $table->timestamps();

            $table->index(['business_id', 'customer_id'], 'gcc_business_customer_idx');
        });

        Schema::create('grocery_customer_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gca_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gca_customer_fk')->cascadeOnDelete();
            $table->string('address_type', 30)->default('residential');
            $table->string('division', 80)->nullable();
            $table->string('district', 80)->nullable();
            $table->string('upazila', 80)->nullable();
            $table->string('area', 120)->nullable();
            $table->string('postal_code', 20)->nullable();
            $table->text('address_line');
            $table->boolean('is_primary')->default(false);
            $table->string('status', 20)->default('active');
            $table->timestamps();

            $table->index(['business_id', 'customer_id'], 'gca_business_customer_idx');
        });

        Schema::create('grocery_customer_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcd_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcd_customer_fk')->cascadeOnDelete();
            $table->string('title', 150);
            $table->string('document_type', 50)->default('other');
            $table->string('file_path', 255);
            $table->string('original_name', 255);
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->foreignId('uploaded_by')->constrained('users', 'id', 'gcd_uploaded_by_fk')->restrictOnDelete();
            $table->timestamps();

            $table->index(['business_id', 'customer_id'], 'gcd_business_customer_idx');
        });

        Schema::create('grocery_customer_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcal_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcal_customer_fk')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users', 'id', 'gcal_actor_fk')->nullOnDelete();
            $table->string('action', 60);
            $table->json('changes')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'customer_id'], 'gcal_business_customer_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customer_audit_logs');
        Schema::dropIfExists('grocery_customer_documents');
        Schema::dropIfExists('grocery_customer_addresses');
        Schema::dropIfExists('grocery_customer_contacts');

        Schema::table('grocery_customers', function (Blueprint $table) {
            $table->dropForeign('gcus_reg_shop_fk');
            $table->dropForeign('gcus_pref_shop_fk');
            $table->dropColumn([
                'identity_type',
                'legal_organization_name',
                'website',
                'primary_contact_person',
                'image_path',
                'registration_shop_id',
                'preferred_shop_id',
                'preferred_language',
                'pricing_preference',
                'credit_eligibility_requested',
            ]);
            $table->dropIndex('gcus_business_phone_idx');
            $table->unique(['business_id', 'primary_phone'], 'gcus_business_phone_unique');
        });
    }
};
