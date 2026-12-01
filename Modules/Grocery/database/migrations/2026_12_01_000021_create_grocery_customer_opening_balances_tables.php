<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_customer_opening_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcob_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcob_customer_fk')->cascadeOnDelete();
            $table->foreignId('shop_id')->nullable()->constrained('shops', 'id', 'gcob_shop_fk')->nullOnDelete();
            $table->string('reference_number', 50);
            $table->string('opening_type', 30); // receivable, advance, confirmed_zero
            $table->decimal('amount', 18, 6)->default('0.000000');
            $table->date('opening_date');
            $table->date('due_date')->nullable();
            $table->string('source_reference', 150)->nullable();
            $table->string('migration_dataset_ref', 100)->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('draft'); // draft, posted, cancelled, reversed
            $table->string('idempotency_key', 100)->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->foreignId('created_by')->constrained('users', 'id', 'gcob_created_by_fk')->restrictOnDelete();
            $table->foreignId('posted_by')->nullable()->constrained('users', 'id', 'gcob_posted_by_fk')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->foreignId('reversed_by')->nullable()->constrained('users', 'id', 'gcob_reversed_by_fk')->nullOnDelete();
            $table->timestamp('reversed_at')->nullable();
            $table->string('reversal_reason', 500)->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'reference_number'], 'gcob_business_ref_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gcob_business_idem_unique');
            $table->index(['business_id', 'customer_id', 'status'], 'gcob_business_cust_status_idx');
        });

        Schema::create('grocery_customer_account_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcae_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcae_customer_fk')->cascadeOnDelete();
            $table->string('entry_type', 50); // opening_receivable, opening_advance, opening_reversal
            $table->string('reference_type', 100);
            $table->unsignedBigInteger('reference_id');
            $table->string('reference_number', 50);
            $table->decimal('debit_amount', 18, 6)->default('0.000000');
            $table->decimal('credit_amount', 18, 6)->default('0.000000');
            $table->decimal('signed_delta', 18, 6)->default('0.000000');
            $table->date('effective_date');
            $table->foreignId('actor_id')->constrained('users', 'id', 'gcae_actor_fk')->restrictOnDelete();
            $table->text('notes')->nullable();
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'idempotency_key'], 'gcae_business_idem_unique');
            $table->index(['business_id', 'customer_id', 'effective_date'], 'gcae_business_cust_date_idx');
        });

        Schema::create('grocery_customer_receivable_obligations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcro_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcro_customer_fk')->cascadeOnDelete();
            $table->string('source_type', 100);
            $table->unsignedBigInteger('source_id');
            $table->string('reference_number', 50);
            $table->decimal('original_amount', 18, 6);
            $table->decimal('remaining_amount', 18, 6);
            $table->date('due_date')->nullable();
            $table->string('status', 20)->default('open'); // open, partially_settled, settled, reversed
            $table->timestamps();

            $table->index(['business_id', 'customer_id', 'status'], 'gcro_business_cust_status_idx');
        });

        Schema::create('grocery_customer_advance_credits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcac_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcac_customer_fk')->cascadeOnDelete();
            $table->string('source_type', 100);
            $table->unsignedBigInteger('source_id');
            $table->string('reference_number', 50);
            $table->decimal('original_amount', 18, 6);
            $table->decimal('remaining_amount', 18, 6);
            $table->string('status', 20)->default('available'); // available, partially_used, exhausted, reversed
            $table->timestamps();

            $table->index(['business_id', 'customer_id', 'status'], 'gcac_business_cust_status_idx');
        });

        Schema::create('grocery_customer_account_projections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcap_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcap_customer_fk')->cascadeOnDelete();
            $table->boolean('is_initialized')->default(false);
            $table->string('initialization_type', 30)->nullable();
            $table->timestamp('initialized_at')->nullable();
            $table->decimal('gross_receivables', 18, 6)->default('0.000000');
            $table->decimal('available_advances', 18, 6)->default('0.000000');
            $table->decimal('net_position', 18, 6)->default('0.000000');
            $table->unsignedBigInteger('last_entry_id')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'customer_id'], 'gcap_business_cust_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customer_account_projections');
        Schema::dropIfExists('grocery_customer_advance_credits');
        Schema::dropIfExists('grocery_customer_receivable_obligations');
        Schema::dropIfExists('grocery_customer_account_entries');
        Schema::dropIfExists('grocery_customer_opening_balances');
    }
};
