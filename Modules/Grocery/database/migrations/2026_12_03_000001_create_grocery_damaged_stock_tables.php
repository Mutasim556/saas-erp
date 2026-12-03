<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_damage_reasons', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('code', 64);
            $table->string('name', 128);
            $table->string('name_bn', 128)->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'grocery_damage_reasons_biz_code_unique');
        });

        Schema::create('grocery_damage_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->string('damage_number', 64)->index();
            $table->dateTime('report_date');
            $table->dateTime('discovery_date')->nullable();
            $table->string('source_type', 64)->default('warehouse_storage');
            $table->unsignedBigInteger('source_id')->nullable();
            $table->string('source_reference', 100)->nullable();
            $table->string('document_status', 32)->default('draft')->index();
            $table->string('disposition_status', 32)->default('awaiting_inspection')->index();
            $table->decimal('total_carrying_value', 16, 4)->default(0);
            $table->decimal('total_written_off_value', 16, 4)->default(0);
            $table->boolean('has_unknown_cost')->default(false);
            $table->text('notes')->nullable();
            $table->text('inspection_findings')->nullable();
            $table->unsignedBigInteger('reported_by')->nullable();
            $table->unsignedBigInteger('inspected_by')->nullable();
            $table->timestamp('inspected_at')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->string('idempotency_key', 100)->nullable()->index();
            $table->timestamps();

            $table->unique(['business_id', 'damage_number'], 'grocery_damage_reports_biz_num_unique');
        });

        Schema::create('grocery_damage_report_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('damage_report_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->index();
            $table->unsignedBigInteger('unit_id')->nullable();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->unsignedBigInteger('damage_reason_id')->nullable()->index();
            $table->decimal('entered_quantity', 16, 6);
            $table->decimal('conversion_factor', 16, 6)->default(1);
            $table->decimal('base_quantity', 16, 6);
            $table->decimal('verified_quantity', 16, 6)->nullable();
            $table->decimal('recovered_quantity', 16, 6)->default(0);
            $table->decimal('supplier_returned_quantity', 16, 6)->default(0);
            $table->decimal('written_off_quantity', 16, 6)->default(0);
            $table->string('severity', 32)->default('moderate');
            $table->string('disposition', 32)->default('awaiting_inspection');
            $table->boolean('is_existing_restricted_stock')->default(false);
            $table->boolean('is_recovery_eligible')->default(false);
            $table->decimal('unit_cost', 16, 6)->nullable();
            $table->decimal('carrying_value', 16, 4)->default(0);
            $table->decimal('written_off_value', 16, 4)->default(0);
            $table->unsignedBigInteger('purchase_return_id')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_damage_report_attachments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('damage_report_id')->index();
            $table->string('file_path', 500);
            $table->string('original_name', 255);
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('uploaded_by')->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_damage_report_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('damage_report_id')->index();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 64);
            $table->string('notes', 500)->nullable();
            $table->json('metadata_json')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_damage_report_audit_logs');
        Schema::dropIfExists('grocery_damage_report_attachments');
        Schema::dropIfExists('grocery_damage_report_lines');
        Schema::dropIfExists('grocery_damage_reports');
        Schema::dropIfExists('grocery_damage_reasons');
    }
};
