<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('grocery_expense_templates')) {
            Schema::create('grocery_expense_templates', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->string('name', 150);
                $table->text('description')->nullable();
                $table->string('description_bn', 255)->nullable();
                $table->unsignedBigInteger('category_id')->index();
                $table->unsignedBigInteger('subcategory_id')->nullable();
                $table->decimal('suggested_amount', 15, 2)->nullable();
                $table->string('amount_type', 20)->default('variable'); // fixed | variable
                $table->unsignedBigInteger('shop_id')->nullable();
                $table->unsignedBigInteger('warehouse_id')->nullable();
                $table->string('payee_name', 150)->nullable();
                $table->string('preferred_payment_method', 40)->nullable();
                $table->unsignedBigInteger('preferred_account_id')->nullable();
                $table->string('suggested_frequency', 40)->nullable();
                $table->boolean('requires_attachment')->default(false);
                $table->text('notes')->nullable();
                $table->unsignedInteger('usage_count')->default(0);
                $table->boolean('is_active')->default(true);
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_expense_templates');
    }
};
