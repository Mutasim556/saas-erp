<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('grocery_cashbook_transactions')) {
            Schema::create('grocery_cashbook_transactions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->unsignedBigInteger('financial_account_id')->index();
                $table->string('transaction_ref', 50);
                $table->string('transaction_type', 40); // money_in | money_out | transfer_out | transfer_in | opening_balance
                $table->string('classification', 50)->default('other_receipt');
                $table->string('direction', 10); // in | out
                $table->decimal('amount', 15, 2);
                $table->decimal('fee_amount', 15, 2)->default(0);
                $table->decimal('balance_before', 15, 2)->default(0);
                $table->decimal('balance_after', 15, 2)->default(0);
                $table->string('counterparty_name', 150)->nullable();
                $table->string('external_ref', 100)->nullable();
                $table->string('transfer_group_ref', 50)->nullable()->index();
                $table->string('status', 30)->default('posted'); // posted | pending | reversed
                $table->text('notes')->nullable();
                $table->date('transaction_date');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_cashbook_transactions');
    }
};
