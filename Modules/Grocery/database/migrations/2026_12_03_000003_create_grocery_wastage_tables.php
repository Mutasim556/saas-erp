<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_waste_reasons', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('code', 50);
            $table->string('name', 120);
            $table->string('name_bn', 150)->nullable();
            $table->string('category', 50)->default('operational'); // operational, spoilage, shrinkage, handling, moisture, other
            $table->text('description')->nullable();
            $table->boolean('is_system')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'grocery_waste_reasons_biz_code_unique');
        });

        Schema::create('grocery_waste_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->string('waste_ref', 50);
            $table->string('waste_mode', 40)->default('confirmed_physical_loss'); // existing_physical_waste | confirmed_physical_loss
            $table->string('status', 30)->default('draft'); // draft | pending_approval | approved | posted | rejected
            $table->date('report_date');
            $table->text('notes')->nullable();
            $table->decimal('total_quantity', 16, 6)->default(0);
            $table->decimal('total_recovered_quantity', 16, 6)->default(0);
            $table->decimal('total_disposed_quantity', 16, 6)->default(0);
            $table->decimal('total_loss_value', 16, 4)->default(0);
            $table->unsignedBigInteger('reported_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('rejected_by')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'waste_ref'], 'grocery_waste_reports_biz_ref_unique');
            $table->index(['business_id', 'status']);
            $table->index(['business_id', 'warehouse_id']);
            $table->index(['business_id', 'report_date']);
        });

        Schema::create('grocery_waste_report_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('waste_report_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->nullable()->index();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->unsignedBigInteger('waste_reason_id')->nullable()->index();
            $table->decimal('quantity', 16, 6);
            $table->decimal('recovered_quantity', 16, 6)->default(0);
            $table->decimal('disposed_quantity', 16, 6)->default(0);
            $table->decimal('unit_cost', 16, 4)->default(0);
            $table->decimal('line_loss_value', 16, 4)->default(0);
            $table->string('line_status', 30)->default('pending'); // pending | restricted | partially_resolved | resolved | posted
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('waste_report_id')
                ->references('id')
                ->on('grocery_waste_reports')
                ->onDelete('cascade');
        });

        Schema::create('grocery_waste_report_attachments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('waste_report_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('file_name');
            $table->string('file_path');
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->unsignedBigInteger('uploaded_by')->nullable();
            $table->timestamps();

            $table->foreign('waste_report_id')
                ->references('id')
                ->on('grocery_waste_reports')
                ->onDelete('cascade');
        });

        Schema::create('grocery_waste_report_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('waste_report_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('action', 60);
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30)->nullable();
            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->unsignedBigInteger('performed_by')->nullable();
            $table->timestamp('performed_at')->useCurrent();

            $table->foreign('waste_report_id')
                ->references('id')
                ->on('grocery_waste_reports')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_waste_report_audit_logs');
        Schema::dropIfExists('grocery_waste_report_attachments');
        Schema::dropIfExists('grocery_waste_report_lines');
        Schema::dropIfExists('grocery_waste_reports');
        Schema::dropIfExists('grocery_waste_reasons');
    }
};
