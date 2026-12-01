<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_payment_methods')) {
            Schema::create('grocery_payment_methods', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->string('code', 40);
                $table->string('name', 120);
                $table->string('name_bn', 120)->nullable();
                $table->string('method_type', 32)->default('cash');
                $table->boolean('requires_reference')->default(false);
                $table->boolean('requires_clearance')->default(false);
                $table->string('status', 24)->default('active');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'code'], 'gpm_business_code_unique');
            });
        }

        if (! Schema::hasTable('grocery_financial_accounts')) {
            Schema::create('grocery_financial_accounts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->string('account_type', 32)->default('cash');
                $table->string('name', 120);
                $table->string('account_number', 80)->nullable();
                $table->decimal('opening_balance', 18, 6)->default(0);
                $table->decimal('current_balance', 18, 6)->default(0);
                $table->boolean('is_initialized')->default(false);
                $table->boolean('allow_overdraft')->default(false);
                $table->string('status', 24)->default('active');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_financial_account_transactions')) {
            Schema::create('grocery_financial_account_transactions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('financial_account_id');
                $table->index('financial_account_id', 'gfat_account_idx');
                $table->string('transaction_type', 40);
                $table->decimal('signed_amount', 18, 6);
                $table->decimal('balance_after', 18, 6);
                $table->string('source_type', 60);
                $table->unsignedBigInteger('source_id');
                $table->date('effective_date');
                $table->string('notes', 255)->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_supplier_payments')) {
            Schema::create('grocery_supplier_payments', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_id')->index();
                $table->string('payment_number', 64);
                $table->date('payment_date');
                $table->string('payment_purpose', 32)->default('invoice_settlement');
                $table->string('currency', 10)->default('BDT');
                $table->decimal('total_payment_amount', 18, 6);
                $table->decimal('allocated_amount', 18, 6)->default(0);
                $table->decimal('unapplied_advance_amount', 18, 6)->default(0);
                $table->string('status', 24)->default('draft');
                $table->string('external_reference', 120)->nullable();
                $table->unsignedBigInteger('paying_shop_id')->nullable();
                $table->text('notes')->nullable();
                $table->string('idempotency_key', 120)->nullable()->unique('gsp_idempotency_unique');
                $table->unsignedInteger('version')->default(1);
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('posted_by')->nullable();
                $table->timestamp('posted_at')->nullable();
                $table->unsignedBigInteger('reversed_by')->nullable();
                $table->timestamp('reversed_at')->nullable();
                $table->string('reversal_reason', 255)->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'payment_number'], 'gsp_business_number_unique');
            });
        }

        if (! Schema::hasTable('grocery_supplier_payment_tenders')) {
            Schema::create('grocery_supplier_payment_tenders', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_payment_id');
                $table->index('supplier_payment_id', 'gspt_payment_idx');
                $table->unsignedBigInteger('payment_method_id');
                $table->unsignedBigInteger('financial_account_id');
                $table->decimal('amount', 18, 6);
                $table->string('external_reference', 120)->nullable();
                $table->string('clearance_status', 24)->default('cleared');
                $table->date('effective_date')->nullable();
                $table->string('notes', 255)->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_supplier_payment_allocations')) {
            Schema::create('grocery_supplier_payment_allocations', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('supplier_id')->index();
                $table->unsignedBigInteger('supplier_payment_id')->nullable();
                $table->index('supplier_payment_id', 'gspa_payment_idx');
                $table->string('source_type', 40)->default('supplier_payment');
                $table->unsignedBigInteger('source_id')->nullable();
                $table->string('target_type', 40)->default('purchase_invoice');
                $table->unsignedBigInteger('target_id');
                $table->decimal('allocated_amount', 18, 6);
                $table->date('effective_date');
                $table->string('status', 24)->default('active');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_supplier_payment_allocations');
        Schema::dropIfExists('grocery_supplier_payment_tenders');
        Schema::dropIfExists('grocery_supplier_payments');
        Schema::dropIfExists('grocery_financial_account_transactions');
        Schema::dropIfExists('grocery_financial_accounts');
        Schema::dropIfExists('grocery_payment_methods');
    }
};
