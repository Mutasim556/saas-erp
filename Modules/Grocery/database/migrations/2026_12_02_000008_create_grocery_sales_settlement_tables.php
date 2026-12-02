<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('grocery_customer_advance_applications');
        Schema::dropIfExists('grocery_sale_invoice_settlement_snapshots');

        Schema::create('grocery_sale_invoice_settlement_snapshots', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('sale_invoice_id');
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->decimal('invoice_amount', 18, 2);
            $table->decimal('previous_gross_outstanding', 18, 2)->default('0.00');
            $table->decimal('available_advance_before', 18, 2)->default('0.00');
            $table->decimal('advance_applied_to_invoice', 18, 2)->default('0.00');
            $table->decimal('advance_applied_to_previous', 18, 2)->default('0.00');
            $table->decimal('payment_allocated_to_invoice', 18, 2)->default('0.00');
            $table->decimal('payment_allocated_to_previous', 18, 2)->default('0.00');
            $table->decimal('new_advance_created', 18, 2)->default('0.00');
            $table->decimal('cash_change_amount', 18, 2)->default('0.00');
            $table->decimal('net_money_retained', 18, 2)->default('0.00');
            $table->decimal('new_invoice_outstanding', 18, 2)->default('0.00');
            $table->decimal('remaining_previous_outstanding', 18, 2)->default('0.00');
            $table->decimal('final_gross_outstanding', 18, 2)->default('0.00');
            $table->decimal('remaining_advance_after', 18, 2)->default('0.00');
            $table->date('credit_due_date')->nullable();
            $table->json('credit_policy_snapshot_json')->nullable();
            $table->unsignedBigInteger('linked_collection_id')->nullable();
            $table->unsignedBigInteger('linked_advance_credit_id')->nullable();
            $table->unsignedBigInteger('linked_obligation_id')->nullable();
            $table->timestamp('posted_at');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gsiss_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gsiss_inv_fk')->references('id')->on('grocery_sale_invoices')->cascadeOnDelete();
            $table->foreign('customer_id', 'gsiss_cust_fk')->references('id')->on('grocery_customers')->nullOnDelete();

            $table->unique(['business_id', 'sale_invoice_id'], 'gsiss_biz_inv_unique');
        });

        Schema::create('grocery_customer_advance_applications', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('customer_id');
            $table->unsignedBigInteger('customer_advance_credit_id');
            $table->unsignedBigInteger('sale_invoice_id')->nullable();
            $table->unsignedBigInteger('obligation_id')->nullable();
            $table->string('application_target', 32);
            $table->decimal('applied_amount', 18, 2);
            $table->string('source_reference_snapshot', 80)->nullable();
            $table->string('target_reference_snapshot', 80)->nullable();
            $table->timestamp('applied_at');
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamps();

            $table->foreign('business_id', 'gcaa_biz_fk')->references('id')->on('businesses')->cascadeOnDelete();
            $table->foreign('customer_id', 'gcaa_cust_fk')->references('id')->on('grocery_customers')->cascadeOnDelete();
            $table->foreign('customer_advance_credit_id', 'gcaa_adv_fk')->references('id')->on('grocery_customer_advance_credits')->cascadeOnDelete();
            $table->foreign('sale_invoice_id', 'gcaa_inv_fk')->references('id')->on('grocery_sale_invoices')->nullOnDelete();
            $table->foreign('obligation_id', 'gcaa_ob_fk')->references('id')->on('grocery_customer_receivable_obligations')->nullOnDelete();

            $table->index(['business_id', 'sale_invoice_id'], 'gcaa_biz_inv_idx');
            $table->index(['business_id', 'customer_id'], 'gcaa_biz_cust_idx');
        });

        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_sale_invoices', 'paid_amount')) {
                $table->decimal('paid_amount', 18, 2)->default('0.00')->after('final_total');
                $table->decimal('due_amount', 18, 2)->default('0.00')->after('paid_amount');
                $table->date('due_date')->nullable()->after('due_amount');
                $table->json('settlement_summary_json')->nullable()->after('tax_summary_json');
            }
        });

        Schema::table('grocery_customer_collections', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_customer_collections', 'sale_payment_id')) {
                $table->unsignedBigInteger('sale_payment_id')->nullable()->after('shop_id');
                $table->unsignedBigInteger('linked_sale_invoice_id')->nullable()->after('sale_payment_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_customer_collections', function (Blueprint $table) {
            if (Schema::hasColumn('grocery_customer_collections', 'sale_payment_id')) {
                $table->dropColumn(['sale_payment_id', 'linked_sale_invoice_id']);
            }
        });

        Schema::table('grocery_sale_invoices', function (Blueprint $table) {
            if (Schema::hasColumn('grocery_sale_invoices', 'paid_amount')) {
                $table->dropColumn(['paid_amount', 'due_amount', 'due_date', 'settlement_summary_json']);
            }
        });

        Schema::dropIfExists('grocery_customer_advance_applications');
        Schema::dropIfExists('grocery_sale_invoice_settlement_snapshots');
    }
};
