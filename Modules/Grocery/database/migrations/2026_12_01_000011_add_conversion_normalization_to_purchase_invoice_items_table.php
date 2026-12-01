<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_purchase_invoice_items', function (Blueprint $table) {
            $table->string('conversion_source', 32)->default('base_unit')->after('base_quantity');
            $table->string('conversion_status', 32)->default('current')->after('conversion_source');
            $table->decimal('normalized_base_unit_cost', 18, 6)->nullable()->after('gross_line_amount');
            $table->decimal('measured_weight_gross', 18, 6)->nullable()->after('normalized_base_unit_cost');
            $table->decimal('measured_weight_tare', 18, 6)->nullable()->after('measured_weight_gross');
            $table->decimal('measured_weight_net', 18, 6)->nullable()->after('measured_weight_tare');
            $table->timestamp('conversion_verified_at')->nullable()->after('measured_weight_net');
        });
    }

    public function down(): void
    {
        Schema::table('grocery_purchase_invoice_items', function (Blueprint $table) {
            $table->dropColumn([
                'conversion_source',
                'conversion_status',
                'normalized_base_unit_cost',
                'measured_weight_gross',
                'measured_weight_tare',
                'measured_weight_net',
                'conversion_verified_at',
            ]);
        });
    }
};
