<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_expiry_write_offs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->index();
            $table->string('write_off_number', 64)->index();
            $table->dateTime('request_date');
            $table->string('document_status', 32)->default('draft')->index();
            $table->string('approval_status', 32)->default('draft')->index();
            $table->string('disposal_status', 32)->default('pending_disposal')->index();
            $table->decimal('total_provisional_value', 16, 4)->default(0);
            $table->decimal('total_posted_loss', 16, 4)->default(0);
            $table->boolean('has_unknown_cost')->default(false);
            $table->string('disposal_method', 120)->nullable();
            $table->string('disposal_location', 191)->nullable();
            $table->date('disposal_date')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('requested_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->string('idempotency_key', 100)->nullable()->index();
            $table->timestamps();

            $table->unique(['business_id', 'write_off_number'], 'grocery_ewo_biz_num_unique');
        });

        Schema::create('grocery_expiry_write_off_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('expiry_write_off_id')->index();
            $table->unsignedBigInteger('product_id')->index();
            $table->unsignedBigInteger('variant_id')->index();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->unsignedBigInteger('unit_id')->nullable();
            $table->decimal('entered_quantity', 16, 6);
            $table->decimal('conversion_factor', 16, 6)->default(1);
            $table->decimal('base_quantity', 16, 6);
            $table->decimal('supplier_returned_quantity', 16, 6)->default(0);
            $table->decimal('written_off_quantity', 16, 6)->default(0);
            $table->decimal('unit_cost', 16, 6)->nullable();
            $table->decimal('provisional_value', 16, 4)->default(0);
            $table->decimal('posted_loss', 16, 4)->default(0);
            $table->unsignedBigInteger('purchase_return_id')->nullable();
            $table->string('reason', 191)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_expiry_write_off_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('expiry_write_off_id')->index();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 64);
            $table->string('notes', 500)->nullable();
            $table->json('metadata_json')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_expiry_write_off_audit_logs');
        Schema::dropIfExists('grocery_expiry_write_off_lines');
        Schema::dropIfExists('grocery_expiry_write_offs');
    }
};
