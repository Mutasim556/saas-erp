<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_supplier_opening_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsob_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsob_supplier_fk')->restrictOnDelete();
            $table->string('reference_number', 50);
            $table->date('opening_date');
            $table->string('entry_mode', 20)->default('summary'); // summary | detailed
            $table->decimal('payable_total', 18, 6)->default('0.000000');
            $table->decimal('advance_total', 18, 6)->default('0.000000');
            $table->decimal('net_opening_balance', 18, 6)->default('0.000000');
            $table->string('currency', 10)->default('BDT');
            $table->string('status', 20)->default('draft'); // draft | posted | cancelled | reversed
            $table->string('previous_account_reference', 120)->nullable();
            $table->text('notes')->nullable();
            $table->string('idempotency_key', 120)->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gsob_created_by_fk')->restrictOnDelete();
            $table->foreignId('posted_by')->nullable()->constrained('users', 'id', 'gsob_posted_by_fk')->nullOnDelete();
            $table->dateTime('posted_at')->nullable();
            $table->foreignId('reversed_by')->nullable()->constrained('users', 'id', 'gsob_reversed_by_fk')->nullOnDelete();
            $table->dateTime('reversed_at')->nullable();
            $table->text('reversal_reason')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'reference_number'], 'gsob_business_ref_unique');
            $table->unique(['business_id', 'idempotency_key'], 'gsob_business_idemp_unique');
            $table->index(['business_id', 'supplier_id', 'status'], 'gsob_business_sup_status_idx');
        });

        Schema::create('grocery_supplier_opening_balance_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsobi_business_fk')->cascadeOnDelete();
            $table->foreignId('opening_balance_id')->constrained('grocery_supplier_opening_balances', 'id', 'gsobi_doc_fk')->cascadeOnDelete();
            $table->string('item_type', 20); // payable | advance
            $table->string('reference_no', 120)->nullable();
            $table->date('original_date')->nullable();
            $table->date('due_date')->nullable();
            $table->decimal('original_amount', 18, 6)->nullable();
            $table->decimal('settled_amount', 18, 6)->nullable();
            $table->decimal('remaining_amount', 18, 6);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_supplier_account_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsat_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsat_supplier_fk')->restrictOnDelete();
            $table->string('transaction_type', 40);
            $table->decimal('signed_amount', 18, 6);
            $table->string('currency', 10)->default('BDT');
            $table->string('source_type', 60);
            $table->unsignedBigInteger('source_id');
            $table->uuid('transaction_group_id')->nullable();
            $table->foreignId('reversal_of_id')->nullable()->constrained('grocery_supplier_account_transactions', 'id', 'gsat_rev_fk')->nullOnDelete();
            $table->date('effective_date');
            $table->dateTime('posted_at');
            $table->string('idempotency_key', 140);
            $table->foreignId('created_by')->constrained('users', 'id', 'gsat_created_by_fk')->restrictOnDelete();
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'idempotency_key'], 'gsat_business_idemp_unique');
            $table->index(['business_id', 'supplier_id', 'effective_date'], 'gsat_business_sup_date_idx');
        });

        Schema::create('grocery_supplier_account_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gsab_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gsab_supplier_fk')->restrictOnDelete();
            $table->string('currency', 10)->default('BDT');
            $table->decimal('net_balance', 18, 6)->default('0.000000');
            $table->foreignId('last_transaction_id')->nullable()->constrained('grocery_supplier_account_transactions', 'id', 'gsab_last_tx_fk')->nullOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'supplier_id'], 'gsab_business_sup_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_supplier_account_balances');
        Schema::dropIfExists('grocery_supplier_account_transactions');
        Schema::dropIfExists('grocery_supplier_opening_balance_items');
        Schema::dropIfExists('grocery_supplier_opening_balances');
    }
};
