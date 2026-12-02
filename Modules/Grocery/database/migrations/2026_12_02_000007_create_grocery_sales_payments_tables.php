<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_payment_methods', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_payment_methods', 'icon')) {
                $table->string('icon', 40)->nullable()->after('method_type');
                $table->string('color', 32)->nullable()->after('icon');
                $table->boolean('requires_confirmation')->default(false)->after('requires_clearance');
                $table->boolean('requires_receiving_account')->default(true)->after('requires_confirmation');
                $table->unsignedBigInteger('default_financial_account_id')->nullable()->after('requires_receiving_account');
                $table->json('allowed_shop_ids')->nullable()->after('default_financial_account_id');
                $table->integer('display_order')->default(0)->after('allowed_shop_ids');

                $table->foreign('default_financial_account_id', 'gpm_def_acc_fk')
                    ->references('id')
                    ->on('grocery_financial_accounts')
                    ->nullOnDelete();
            }
        });

        Schema::table('grocery_financial_accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_financial_accounts', 'is_default')) {
                $table->boolean('is_default')->default(false)->after('allow_overdraft');
            }
        });

        Schema::dropIfExists('grocery_sale_payment_audit_logs');
        Schema::dropIfExists('grocery_sale_payment_allocations');
        Schema::dropIfExists('grocery_sale_payment_tenders');
        Schema::dropIfExists('grocery_sale_payments');
        Schema::dropIfExists('grocery_payment_method_audit_logs');

        Schema::create('grocery_payment_method_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('payment_method_id')->nullable();
            $table->unsignedBigInteger('financial_account_id')->nullable();
            $table->string('event', 60);
            $table->json('payload_json')->nullable();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('business_id', 'gsalpmal_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->index(['business_id', 'created_at'], 'gsalpmal_biz_created_idx');
        });

        Schema::create('grocery_sale_payments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('shop_id')->nullable();
            $table->unsignedBigInteger('sale_invoice_id')->nullable();
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->unsignedBigInteger('operator_user_id');
            $table->string('payment_reference', 60);
            $table->string('currency', 3)->default('BDT');
            $table->timestamp('payment_date');
            $table->decimal('invoice_payable_amount', 18, 2)->default('0.00');
            $table->decimal('total_cash_tendered', 18, 2)->default('0.00');
            $table->decimal('total_electronic_entered', 18, 2)->default('0.00');
            $table->decimal('total_electronic_confirmed', 18, 2)->default('0.00');
            $table->decimal('total_confirmed_tendered', 18, 2)->default('0.00');
            $table->decimal('cash_change_amount', 18, 2)->default('0.00');
            $table->decimal('net_cash_retained', 18, 2)->default('0.00');
            $table->decimal('net_electronic_retained', 18, 2)->default('0.00');
            $table->decimal('net_total_retained', 18, 2)->default('0.00');
            $table->decimal('allocated_to_invoice_amount', 18, 2)->default('0.00');
            $table->decimal('electronic_excess_amount', 18, 2)->default('0.00');
            $table->decimal('remaining_unpaid_amount', 18, 2)->default('0.00');
            $table->string('confirmation_status', 32)->default('draft');
            $table->string('posting_status', 32)->default('draft');
            $table->string('idempotency_key', 120);
            $table->text('notes')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsalpay_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('shop_id', 'gsalpay_shop_fk')->references('id')->on('shops')->nullOnDelete();
            $table->foreign('sale_invoice_id', 'gsalpay_inv_fk')->references('id')->on('grocery_sale_invoices')->nullOnDelete();
            $table->foreign('customer_id', 'gsalpay_cust_fk')->references('id')->on('grocery_customers')->nullOnDelete();
            $table->foreign('operator_user_id', 'gsalpay_op_fk')->references('id')->on('users');

            $table->unique(['business_id', 'payment_reference'], 'gsalpay_biz_ref_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gsalpay_biz_idem_unique');
            $table->index(['business_id', 'sale_invoice_id'], 'gsalpay_biz_inv_idx');
            $table->index(['business_id', 'posting_status', 'payment_date'], 'gsalpay_biz_status_date_idx');
        });

        Schema::create('grocery_sale_payment_tenders', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_payment_id');
            $table->string('tender_key', 64);
            $table->unsignedBigInteger('payment_method_id');
            $table->unsignedBigInteger('financial_account_id');
            $table->string('method_type_snapshot', 32);
            $table->string('method_name_snapshot', 120);
            $table->string('account_name_snapshot', 120);
            $table->decimal('tendered_amount', 18, 2);
            $table->decimal('cash_change_amount', 18, 2)->default('0.00');
            $table->decimal('net_retained_amount', 18, 2);
            $table->string('external_reference', 120)->nullable();
            $table->string('confirmation_status', 32)->default('confirmed');
            $table->string('confirmation_source', 32)->default('cash_immediate');
            $table->unsignedBigInteger('confirmed_by')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->unsignedBigInteger('financial_account_transaction_id')->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();

            $table->foreign('business_id', 'gsalpt_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_payment_id', 'gsalpt_pay_fk')->references('id')->on('grocery_sale_payments')->cascadeOnDelete();
            $table->foreign('payment_method_id', 'gsalpt_pm_fk')->references('id')->on('grocery_payment_methods');
            $table->foreign('financial_account_id', 'gsalpt_fa_fk')->references('id')->on('grocery_financial_accounts');
            $table->foreign('financial_account_transaction_id', 'gsalpt_fat_fk')->references('id')->on('grocery_financial_account_transactions')->nullOnDelete();

            $table->unique(['business_id', 'payment_method_id', 'financial_account_id', 'external_reference'], 'gsalpt_biz_pm_fa_ref_unique');
            $table->index(['business_id', 'sale_payment_id'], 'gsalpt_biz_pay_idx');
        });

        Schema::create('grocery_sale_payment_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_payment_id');
            $table->unsignedBigInteger('sale_invoice_id');
            $table->string('allocation_target', 40)->default('current_invoice');
            $table->decimal('allocated_amount', 18, 2);
            $table->timestamp('allocated_at');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsalpa_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_payment_id', 'gsalpa_pay_fk')->references('id')->on('grocery_sale_payments')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gsalpa_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();

            $table->index(['business_id', 'sale_invoice_id'], 'gsalpa_biz_inv_idx');
        });

        Schema::create('grocery_sale_payment_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_payment_id');
            $table->string('event', 60);
            $table->string('previous_status', 32)->nullable();
            $table->string('new_status', 32)->nullable();
            $table->string('reason', 255)->nullable();
            $table->json('payload_json')->nullable();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('business_id', 'gsalpal_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_payment_id', 'gsalpal_pay_fk')->references('id')->on('grocery_sale_payments')->cascadeOnDelete();

            $table->index(['business_id', 'sale_payment_id'], 'gsalpal_biz_pay_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_sale_payment_audit_logs');
        Schema::dropIfExists('grocery_sale_payment_allocations');
        Schema::dropIfExists('grocery_sale_payment_tenders');
        Schema::dropIfExists('grocery_sale_payments');
        Schema::dropIfExists('grocery_payment_method_audit_logs');

        Schema::table('grocery_financial_accounts', function (Blueprint $table) {
            if (Schema::hasColumn('grocery_financial_accounts', 'is_default')) {
                $table->dropColumn('is_default');
            }
        });

        Schema::table('grocery_payment_methods', function (Blueprint $table) {
            if (Schema::hasColumn('grocery_payment_methods', 'default_financial_account_id')) {
                $table->dropForeign('gpm_def_acc_fk');
                $table->dropColumn([
                    'icon',
                    'color',
                    'requires_confirmation',
                    'requires_receiving_account',
                    'default_financial_account_id',
                    'allowed_shop_ids',
                    'display_order',
                ]);
            }
        });
    }
};
