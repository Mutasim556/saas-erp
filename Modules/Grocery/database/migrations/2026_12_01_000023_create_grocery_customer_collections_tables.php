<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_customer_collections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gccol_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gccol_customer_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gccol_shop_fk')->nullOnDelete();
            $table->string('reference_number', 50);
            $table->string('collection_type', 30)->default('due_collection'); // due_collection, advance_receipt, advance_application
            $table->date('collection_date');
            $table->decimal('total_tender_amount', 18, 6)->default('0.000000');
            $table->decimal('applied_advance_amount', 18, 6)->default('0.000000');
            $table->decimal('allocated_due_amount', 18, 6)->default('0.000000');
            $table->decimal('excess_to_advance_amount', 18, 6)->default('0.000000');
            $table->string('status', 20)->default('draft'); // draft, posted, cancelled, reversed
            $table->string('idempotency_key', 100)->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gccol_created_by_fk')->restrictOnDelete();
            $table->foreignId('posted_by')->nullable()->constrained('users', 'id', 'gccol_posted_by_fk')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->foreignId('reversed_by')->nullable()->constrained('users', 'id', 'gccol_reversed_by_fk')->nullOnDelete();
            $table->timestamp('reversed_at')->nullable();
            $table->string('reversal_reason', 500)->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'reference_number'], 'gccol_business_ref_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gccol_business_idem_unique');
            $table->index(['business_id', 'customer_id', 'status'], 'gccol_business_cust_status_idx');
        });

        Schema::create('grocery_customer_collection_tenders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcct_business_fk')->cascadeOnDelete();
            $table->foreignId('collection_id')->constrained('grocery_customer_collections', 'id', 'gcct_collection_fk')->cascadeOnDelete();
            $table->foreignId('payment_method_id')->constrained('grocery_payment_methods', 'id', 'gcct_method_fk')->restrictOnDelete();
            $table->foreignId('financial_account_id')->constrained('grocery_financial_accounts', 'id', 'gcct_account_fk')->restrictOnDelete();
            $table->decimal('amount', 18, 6);
            $table->string('reference', 150)->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_customer_collection_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcca_business_fk')->cascadeOnDelete();
            $table->foreignId('collection_id')->constrained('grocery_customer_collections', 'id', 'gcca_collection_fk')->cascadeOnDelete();
            $table->foreignId('obligation_id')->constrained('grocery_customer_receivable_obligations', 'id', 'gcca_obligation_fk')->restrictOnDelete();
            $table->decimal('allocated_amount', 18, 6);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customer_collection_allocations');
        Schema::dropIfExists('grocery_customer_collection_tenders');
        Schema::dropIfExists('grocery_customer_collections');
    }
};
