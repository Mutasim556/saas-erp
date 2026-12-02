<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_print_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();

            // Branding
            $table->string('business_name_en')->nullable();
            $table->string('business_name_bn')->nullable();
            $table->string('logo_path')->nullable();
            $table->boolean('show_logo')->default(true);
            $table->string('address_en', 500)->nullable();
            $table->string('address_bn', 500)->nullable();
            $table->string('phone', 64)->nullable();
            $table->string('email', 128)->nullable();
            $table->string('website', 191)->nullable();
            $table->string('tax_registration_no', 128)->nullable();
            $table->string('accent_color', 24)->default('#4f46e5');

            // Paper & Language Defaults
            $table->enum('default_paper_size', ['a4', '80mm', '58mm'])->default('80mm');
            $table->enum('default_language', ['en', 'bn', 'bilingual'])->default('bilingual');
            $table->enum('numeral_style', ['en', 'bn'])->default('en');
            $table->enum('default_copy_mode', ['customer', 'office', 'both'])->default('customer');
            $table->unsignedTinyInteger('default_copy_count')->default(1);
            $table->boolean('auto_open_print_dialog')->default(false);

            // Paper dimensions & margins (mm)
            $table->decimal('a4_margin_top_mm', 5, 2)->default(10.00);
            $table->decimal('a4_margin_right_mm', 5, 2)->default(10.00);
            $table->decimal('a4_margin_bottom_mm', 5, 2)->default(10.00);
            $table->decimal('a4_margin_left_mm', 5, 2)->default(10.00);
            $table->decimal('thermal_80_width_mm', 5, 2)->default(72.00);
            $table->decimal('thermal_80_margin_mm', 5, 2)->default(3.00);
            $table->decimal('thermal_58_width_mm', 5, 2)->default(48.00);
            $table->decimal('thermal_58_margin_mm', 5, 2)->default(2.00);

            // Optional Template Sections
            $table->boolean('show_product_bangla_name')->default(true);
            $table->boolean('show_sku')->default(true);
            $table->boolean('show_product_barcode')->default(false);
            $table->boolean('show_discount_detail')->default(true);
            $table->boolean('show_customer_account_summary')->default(true);
            $table->boolean('show_signatures')->default(true);
            $table->boolean('show_invoice_barcode')->default(true);
            $table->boolean('show_qr_code')->default(false);

            // Messages & Labels
            $table->string('header_message', 500)->nullable();
            $table->string('footer_message', 500)->nullable();
            $table->string('thank_you_message', 500)->default('Thank you for shopping with us!');
            $table->string('thank_you_message_bn', 500)->default('আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!');
            $table->string('return_policy_text', 1000)->nullable();
            $table->string('customer_signature_label', 100)->default('Customer Signature');
            $table->string('authorized_signature_label', 100)->default('Authorized Signature');

            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'shop_id'], 'grocery_print_settings_biz_shop_unique');
        });

        Schema::create('grocery_print_profiles', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('profile_name', 100);
            $table->enum('paper_size', ['a4', '80mm', '58mm'])->default('80mm');
            $table->decimal('printable_width_mm', 5, 2)->nullable();
            $table->decimal('margin_mm', 5, 2)->nullable();
            $table->unsignedTinyInteger('font_size_pt')->default(9);
            $table->enum('default_language', ['en', 'bn', 'bilingual'])->default('bilingual');
            $table->boolean('show_logo')->default(true);
            $table->unsignedTinyInteger('copy_count')->default(1);
            $table->boolean('auto_open_print_dialog')->default(false);
            $table->boolean('is_default')->default(false);
            $table->timestamps();
        });

        Schema::create('grocery_print_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('document_type', 64)->index();
            $table->unsignedBigInteger('document_id')->nullable()->index();
            $table->string('document_reference', 100)->index();
            $table->enum('event_type', ['pdf_generated', 'print_requested', 'reprint_requested', 'test_print'])->index();
            $table->enum('paper_size', ['a4', '80mm', '58mm'])->default('a4');
            $table->enum('language', ['en', 'bn', 'bilingual'])->default('en');
            $table->enum('copy_type', ['customer', 'office', 'both'])->default('customer');
            $table->unsignedTinyInteger('copy_count')->default(1);
            $table->json('metadata_json')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_print_audit_logs');
        Schema::dropIfExists('grocery_print_profiles');
        Schema::dropIfExists('grocery_print_settings');
    }
};
