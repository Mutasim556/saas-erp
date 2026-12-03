<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('grocery_cash_registers')) {
            Schema::create('grocery_cash_registers', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->unsignedBigInteger('financial_account_id')->nullable();
                $table->string('name', 120);
                $table->string('name_bn', 150)->nullable();
                $table->string('code', 50);
                $table->decimal('default_opening_float', 15, 2)->default(0);
                $table->decimal('max_drawer_balance', 15, 2)->nullable();
                $table->string('status', 30)->default('available'); // available | open | inactive | maintenance
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->softDeletes();

                $table->unique(['business_id', 'code'], 'grocery_cr_biz_code_unique');
            });
        }

        if (!Schema::hasTable('grocery_cashier_shifts')) {
            Schema::create('grocery_cashier_shifts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->unsignedBigInteger('cash_register_id')->index();
                $table->unsignedBigInteger('cashier_id')->index();
                $table->string('shift_ref', 50);
                $table->string('status', 30)->default('open'); // open | closing | pending_review | closed
                $table->string('reconciliation_status', 30)->default('pending'); // pending | balanced | shortage | overage
                $table->decimal('opening_cash', 15, 2)->default(0);
                $table->string('opening_source', 40)->default('carried_forward'); // carried_forward | account_transfer | initial_float
                $table->decimal('cash_in_total', 15, 2)->default(0);
                $table->decimal('cash_out_total', 15, 2)->default(0);
                $table->decimal('expected_closing_cash', 15, 2)->default(0);
                $table->decimal('counted_closing_cash', 15, 2)->nullable();
                $table->decimal('difference_amount', 15, 2)->default(0);
                $table->string('closing_disposition', 40)->nullable();
                $table->timestamp('opened_at');
                $table->timestamp('closed_at')->nullable();
                $table->unsignedBigInteger('approved_by')->nullable();
                $table->timestamp('approved_at')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('grocery_cash_register_movements')) {
            Schema::create('grocery_cash_register_movements', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->unsignedBigInteger('cash_register_id')->index();
                $table->unsignedBigInteger('shift_id')->index();
                $table->string('movement_ref', 50);
                $table->string('movement_type', 40); // opening_float | cash_in | cash_out | sales_receipt | refund | expense_payment | closing_transfer
                $table->decimal('amount', 15, 2);
                $table->string('direction', 10); // in | out
                $table->decimal('running_balance', 15, 2)->default(0);
                $table->unsignedBigInteger('source_account_id')->nullable();
                $table->unsignedBigInteger('destination_account_id')->nullable();
                $table->string('reason', 255)->nullable();
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamp('movement_at');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('grocery_cash_counts')) {
            Schema::create('grocery_cash_counts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shift_id')->index();
                $table->unsignedBigInteger('cash_register_id')->index();
                $table->string('count_type', 20); // opening | interim | closing
                $table->decimal('counted_total', 15, 2);
                $table->decimal('expected_total', 15, 2)->nullable();
                $table->decimal('difference_amount', 15, 2)->nullable();
                $table->json('denominations_json')->nullable();
                $table->boolean('is_blind')->default(false);
                $table->unsignedBigInteger('counted_by')->nullable();
                $table->timestamp('counted_at');
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_cash_counts');
        Schema::dropIfExists('grocery_cash_register_movements');
        Schema::dropIfExists('grocery_cashier_shifts');
        Schema::dropIfExists('grocery_cash_registers');
    }
};
