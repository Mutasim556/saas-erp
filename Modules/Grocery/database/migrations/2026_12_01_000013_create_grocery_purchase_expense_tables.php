<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_purchase_expense_categories')) {
            Schema::create('grocery_purchase_expense_categories', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('code', 40);
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->text('description')->nullable();
            $table->string('default_cost_treatment', 32)->default('capitalizable');
            $table->string('default_allocation_method', 40)->default('proportional_net_value');
            $table->string('status', 24)->default('active');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'code'], 'gpec_business_code_unique');
            });
        }

        if (! Schema::hasTable('grocery_purchase_invoice_expenses')) {
            Schema::create('grocery_purchase_invoice_expenses', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('purchase_invoice_id')->index();
            $table->unsignedBigInteger('expense_category_id')->index();
            $table->string('description', 255)->nullable();
            $table->decimal('amount', 18, 6);
            $table->string('currency', 10)->default('BDT');
            $table->string('billing_source_type', 32)->default('third_party');
            $table->string('beneficiary_reference', 120)->nullable();
            $table->string('external_document_reference', 120)->nullable();
            $table->date('expense_date')->nullable();
            $table->string('cost_treatment', 32)->default('capitalizable');
            $table->string('allocation_method', 40)->default('proportional_net_value');
            $table->string('status', 24)->default('active');
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_purchase_expense_allocations')) {
            Schema::create('grocery_purchase_expense_allocations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->unsignedBigInteger('purchase_invoice_expense_id');
            $table->unsignedBigInteger('purchase_invoice_item_id');
            $table->index('business_id', 'gpea_business_idx');
            $table->index('purchase_invoice_expense_id', 'gpea_expense_idx');
            $table->index('purchase_invoice_item_id', 'gpea_item_idx');
            $table->string('allocation_method', 40);
            $table->decimal('allocation_basis_quantity', 18, 6)->nullable();
            $table->string('allocation_basis_unit', 32)->nullable();
            $table->decimal('allocation_weight', 18, 6)->default(0);
            $table->decimal('allocated_amount', 18, 6);
            $table->decimal('rounding_residual', 18, 6)->default(0);
            $table->unsignedInteger('calculation_version')->default(1);
            $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_purchase_expense_allocations');
        Schema::dropIfExists('grocery_purchase_invoice_expenses');
        Schema::dropIfExists('grocery_purchase_expense_categories');
    }
};
