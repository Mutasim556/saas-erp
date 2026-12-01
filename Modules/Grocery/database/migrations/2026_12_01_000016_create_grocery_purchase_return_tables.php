<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_purchase_returns')) {
            Schema::create('grocery_purchase_returns', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_id')->index();
                $table->unsignedBigInteger('purchase_invoice_id')->index();
                $table->unsignedBigInteger('return_warehouse_id')->index();
                $table->string('return_number', 64);
                $table->date('return_date');
                $table->string('return_reason', 64);
                $table->string('document_status', 24)->default('draft');
                $table->string('dispatch_status', 24)->default('not_dispatched');
                $table->string('supplier_acceptance_status', 24)->default('pending');
                $table->string('settlement_status', 24)->default('pending');
                $table->string('replacement_status', 24)->default('not_applicable');
                $table->decimal('expected_credit_amount', 18, 6)->default(0);
                $table->decimal('confirmed_credit_amount', 18, 6)->default(0);
                $table->decimal('settled_amount', 18, 6)->default(0);
                $table->decimal('refunded_amount', 18, 6)->default(0);
                $table->string('idempotency_key', 120)->nullable()->unique('gpr_idempotency_unique');
                $table->unsignedInteger('version')->default(1);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('dispatched_by')->nullable();
                $table->timestamp('dispatched_at')->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'return_number'], 'gpr_business_number_unique');
            });
        }

        if (! Schema::hasTable('grocery_purchase_return_items')) {
            Schema::create('grocery_purchase_return_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('purchase_return_id');
                $table->index('purchase_return_id', 'gpri_return_idx');
                $table->unsignedBigInteger('purchase_invoice_item_id');
                $table->unsignedBigInteger('variant_id');
                $table->unsignedBigInteger('unit_id');
                $table->decimal('quantity', 18, 6);
                $table->decimal('base_quantity', 18, 6);
                $table->decimal('unit_credit_rate', 18, 6)->default(0);
                $table->decimal('expected_credit_amount', 18, 6)->default(0);
                $table->decimal('carrying_value_removed', 18, 6)->default(0);
                $table->decimal('promised_replacement_qty', 18, 6)->default(0);
                $table->decimal('received_replacement_qty', 18, 6)->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_purchase_return_settlements')) {
            Schema::create('grocery_purchase_return_settlements', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('purchase_return_id');
                $table->index('purchase_return_id', 'gprs_return_idx');
                $table->unsignedBigInteger('supplier_id')->index();
                $table->string('settlement_type', 32);
                $table->decimal('amount', 18, 6);
                $table->string('credit_note_number', 80)->nullable();
                $table->unsignedBigInteger('financial_account_id')->nullable();
                $table->unsignedBigInteger('target_invoice_id')->nullable();
                $table->date('effective_date');
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_purchase_return_settlements');
        Schema::dropIfExists('grocery_purchase_return_items');
        Schema::dropIfExists('grocery_purchase_returns');
    }
};
