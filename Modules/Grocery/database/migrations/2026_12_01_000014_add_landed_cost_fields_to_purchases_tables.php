<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_purchase_invoices', function (Blueprint $table) {
            $table->string('invoice_discount_type', 24)->default('none')->after('document_status');
            $table->decimal('invoice_discount_input', 18, 6)->default(0)->after('invoice_discount_type');
            $table->decimal('invoice_discount_amount', 18, 6)->default(0)->after('invoice_discount_input');
            $table->string('tax_calculation_mode', 24)->default('exclusive')->after('invoice_discount_amount');
            $table->decimal('tax_rate_percent', 8, 4)->default(0)->after('tax_calculation_mode');
            $table->string('tax_recoverability', 24)->default('nonrecoverable')->after('tax_rate_percent');
            $table->decimal('total_recoverable_tax', 18, 6)->default(0)->after('tax_recoverability');
            $table->decimal('total_nonrecoverable_tax', 18, 6)->default(0)->after('total_recoverable_tax');
            $table->decimal('total_landed_acquisition_value', 18, 6)->nullable()->after('total_nonrecoverable_tax');
            $table->decimal('total_supplier_obligation', 18, 6)->nullable()->after('total_landed_acquisition_value');
            $table->decimal('total_third_party_obligation', 18, 6)->nullable()->after('total_supplier_obligation');
        });

        Schema::table('grocery_purchase_invoice_items', function (Blueprint $table) {
            $table->string('discount_type', 24)->default('none')->after('gross_line_amount');
            $table->decimal('discount_input', 18, 6)->default(0)->after('discount_type');
            $table->decimal('line_discount_amount', 18, 6)->default(0)->after('discount_input');
            $table->decimal('net_merchandise_amount', 18, 6)->nullable()->after('line_discount_amount');
            $table->decimal('allocated_invoice_discount', 18, 6)->default(0)->after('net_merchandise_amount');
            $table->decimal('allocated_expense_amount', 18, 6)->default(0)->after('allocated_invoice_discount');
            $table->decimal('recoverable_tax_amount', 18, 6)->default(0)->after('allocated_expense_amount');
            $table->decimal('nonrecoverable_tax_amount', 18, 6)->default(0)->after('recoverable_tax_amount');
            $table->decimal('bonus_quantity', 18, 6)->default(0)->after('nonrecoverable_tax_amount');
            $table->decimal('landed_acquisition_value', 18, 6)->nullable()->after('bonus_quantity');
            $table->decimal('landed_cost_per_base_unit', 18, 6)->nullable()->after('landed_acquisition_value');
        });
    }

    public function down(): void
    {
        Schema::table('grocery_purchase_invoice_items', function (Blueprint $table) {
            $table->dropColumn([
                'discount_type',
                'discount_input',
                'line_discount_amount',
                'net_merchandise_amount',
                'allocated_invoice_discount',
                'allocated_expense_amount',
                'recoverable_tax_amount',
                'nonrecoverable_tax_amount',
                'bonus_quantity',
                'landed_acquisition_value',
                'landed_cost_per_base_unit',
            ]);
        });

        Schema::table('grocery_purchase_invoices', function (Blueprint $table) {
            $table->dropColumn([
                'invoice_discount_type',
                'invoice_discount_input',
                'invoice_discount_amount',
                'tax_calculation_mode',
                'tax_rate_percent',
                'tax_recoverability',
                'total_recoverable_tax',
                'total_nonrecoverable_tax',
                'total_landed_acquisition_value',
                'total_supplier_obligation',
                'total_third_party_obligation',
            ]);
        });
    }
};
