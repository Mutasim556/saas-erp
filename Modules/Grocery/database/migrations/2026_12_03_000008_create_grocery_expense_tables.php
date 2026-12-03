<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_expense_categories', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('parent_id')->nullable()->index();
            $table->string('code', 50);
            $table->string('name', 120);
            $table->string('name_bn', 150)->nullable();
            $table->string('classification', 40)->default('operating'); // operating | administrative | selling_distribution | warehouse | employee | financial | other
            $table->string('icon', 50)->nullable();
            $table->string('color', 30)->default('indigo');
            $table->boolean('requires_approval')->default(false);
            $table->boolean('requires_attachment')->default(false);
            $table->boolean('is_system')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->text('description')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'grocery_exp_cat_biz_code_unique');
        });

        Schema::create('grocery_expenses', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->nullable()->index();
            $table->string('expense_ref', 50);
            $table->string('title', 180)->nullable();
            $table->string('external_ref', 100)->nullable();
            $table->date('expense_date');
            $table->date('due_date')->nullable();
            $table->string('payee_type', 40)->default('other'); // supplier | employee | service_provider | utility | landlord | other
            $table->string('payee_name', 150)->nullable();
            $table->unsignedBigInteger('supplier_id')->nullable()->index();
            $table->unsignedBigInteger('employee_id')->nullable()->index();
            $table->string('status', 30)->default('draft'); // draft | pending_approval | approved | posted | rejected | reversed
            $table->string('payment_status', 30)->default('unpaid'); // unpaid | partially_paid | paid
            $table->decimal('subtotal', 16, 2)->default(0);
            $table->decimal('discount_amount', 16, 2)->default(0);
            $table->decimal('tax_amount', 16, 2)->default(0);
            $table->decimal('total_amount', 16, 2)->default(0);
            $table->decimal('paid_amount', 16, 2)->default(0);
            $table->decimal('outstanding_amount', 16, 2)->default(0);
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('posted_by')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->unsignedBigInteger('reversed_by')->nullable();
            $table->timestamp('reversed_at')->nullable();
            $table->text('reversal_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'expense_ref'], 'grocery_exp_biz_ref_unique');
            $table->index(['business_id', 'status']);
            $table->index(['business_id', 'payment_status']);
            $table->index(['business_id', 'expense_date']);
        });

        Schema::create('grocery_expense_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('expense_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('category_id')->index();
            $table->string('description', 250);
            $table->decimal('quantity', 16, 4)->default(1);
            $table->decimal('unit_amount', 16, 2)->default(0);
            $table->decimal('line_total', 16, 2)->default(0);
            $table->timestamps();

            $table->foreign('expense_id')->references('id')->on('grocery_expenses')->onDelete('cascade');
        });

        Schema::create('grocery_expense_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('expense_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->nullable()->index();
            $table->unsignedBigInteger('warehouse_id')->nullable()->index();
            $table->string('allocation_type', 20)->default('fixed'); // fixed | percentage
            $table->decimal('percentage', 8, 4)->nullable();
            $table->decimal('amount', 16, 2)->default(0);
            $table->timestamps();

            $table->foreign('expense_id')->references('id')->on('grocery_expenses')->onDelete('cascade');
        });

        Schema::create('grocery_expense_payments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('expense_id')->index();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('payment_ref', 50);
            $table->date('payment_date');
            $table->string('payment_method', 40)->default('cash'); // cash | bank | mobile_banking | card | other
            $table->unsignedBigInteger('account_id')->nullable()->index();
            $table->decimal('amount', 16, 2)->default(0);
            $table->string('reference', 120)->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('recorded_by')->nullable();
            $table->timestamps();

            $table->foreign('expense_id')->references('id')->on('grocery_expenses')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_expense_payments');
        Schema::dropIfExists('grocery_expense_allocations');
        Schema::dropIfExists('grocery_expense_lines');
        Schema::dropIfExists('grocery_expenses');
        Schema::dropIfExists('grocery_expense_categories');
    }
};
