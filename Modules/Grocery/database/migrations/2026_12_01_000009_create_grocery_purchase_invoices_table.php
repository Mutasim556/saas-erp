<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_purchase_invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpi_business_fk')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('grocery_suppliers', 'id', 'gpi_supplier_fk')->restrictOnDelete();
            $table->string('invoice_number', 50);
            $table->string('supplier_invoice_number', 120)->nullable();
            $table->string('external_reference', 120)->nullable();
            $table->foreignId('purchasing_shop_id')->nullable()->constrained('shops', 'id', 'gpi_shop_fk')->nullOnDelete();
            $table->foreignId('receiving_warehouse_id')->constrained('warehouses', 'id', 'gpi_warehouse_fk')->restrictOnDelete();
            $table->date('invoice_date');
            $table->date('expected_delivery_date')->nullable();
            $table->date('due_date')->nullable();
            $table->string('purchase_origin_type', 30)->default('direct_purchase');
            $table->string('payment_arrangement', 30)->default('cash');
            $table->unsignedInteger('credit_period_days_snapshot')->nullable();
            $table->string('currency', 10)->default('BDT');
            $table->decimal('subtotal', 18, 6)->nullable();
            $table->decimal('discount_total', 18, 6)->nullable();
            $table->decimal('tax_total', 18, 6)->nullable();
            $table->decimal('supplier_billed_expense_total', 18, 6)->nullable();
            $table->decimal('supplier_invoice_total', 18, 6)->nullable();
            $table->string('document_status', 30)->default('draft');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gpi_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gpi_updated_by_fk')->nullOnDelete();
            $table->foreignId('posted_by')->nullable()->constrained('users', 'id', 'gpi_posted_by_fk')->nullOnDelete();
            $table->dateTime('posted_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users', 'id', 'gpi_cancelled_by_fk')->nullOnDelete();
            $table->dateTime('cancelled_at')->nullable();
            $table->text('cancellation_reason')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'invoice_number'], 'gpi_business_inv_unique');
            $table->index(['business_id', 'document_status', 'invoice_date'], 'gpi_business_status_date_idx');
            $table->index(['business_id', 'supplier_id'], 'gpi_business_supplier_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_purchase_invoices');
    }
};
