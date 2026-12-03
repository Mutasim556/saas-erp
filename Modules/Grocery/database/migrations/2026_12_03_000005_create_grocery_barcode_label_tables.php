<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_barcode_label_templates', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('code', 50);
            $table->string('name', 150);
            $table->string('template_type', 40)->default('standard'); // standard | retail_price | wholesale | batch_expiry | repacked | shelf | warehouse
            $table->decimal('width_mm', 8, 2)->default(50.00);
            $table->decimal('height_mm', 8, 2)->default(30.00);
            $table->string('barcode_format', 30)->default('CODE128');
            $table->string('language', 20)->default('bilingual'); // en | bn | bilingual
            $table->json('elements_json')->nullable();
            $table->boolean('is_system')->default(false);
            $table->boolean('is_active')->default(true);
            $table->boolean('is_default')->default(false);
            $table->unsignedInteger('version')->default(1);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'grocery_bl_tpl_biz_code_unique');
        });

        Schema::create('grocery_barcode_printer_profiles', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('name', 120);
            $table->string('manufacturer_model', 120)->nullable();
            $table->string('printer_type', 40)->default('thermal'); // thermal | a4_sheet | browser
            $table->decimal('width_mm', 8, 2)->default(50.00);
            $table->decimal('height_mm', 8, 2)->default(30.00);
            $table->unsignedInteger('dpi')->default(203);
            $table->string('orientation', 20)->default('portrait');
            $table->boolean('is_default')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('grocery_barcode_print_jobs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->nullable()->index();
            $table->string('job_ref', 50);
            $table->string('source_type', 40)->default('manual'); // manual | purchase | repacking | batch | stock
            $table->unsignedBigInteger('source_id')->nullable();
            $table->unsignedBigInteger('template_id')->nullable()->index();
            $table->unsignedInteger('template_version')->default(1);
            $table->unsignedBigInteger('printer_profile_id')->nullable()->index();
            $table->string('status', 30)->default('generated'); // draft | generated | print_requested | user_confirmed | cancelled
            $table->unsignedInteger('total_products')->default(0);
            $table->unsignedInteger('total_labels')->default(0);
            $table->unsignedInteger('reprint_count')->default(0);
            $table->unsignedBigInteger('requested_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'job_ref'], 'grocery_bl_jobs_biz_ref_unique');
        });

        Schema::create('grocery_barcode_print_job_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('print_job_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->string('barcode', 100);
            $table->string('barcode_format', 30)->default('CODE128');
            $table->string('price_source', 40)->default('retail'); // retail | wholesale | none | custom
            $table->decimal('label_price', 16, 2)->nullable();
            $table->unsignedInteger('label_count')->default(1);
            $table->timestamps();

            $table->foreign('print_job_id')->references('id')->on('grocery_barcode_print_jobs')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_barcode_print_job_items');
        Schema::dropIfExists('grocery_barcode_print_jobs');
        Schema::dropIfExists('grocery_barcode_printer_profiles');
        Schema::dropIfExists('grocery_barcode_label_templates');
    }
};
