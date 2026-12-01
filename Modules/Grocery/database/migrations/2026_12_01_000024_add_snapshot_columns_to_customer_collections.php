<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_customer_collections', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_customer_collections', 'previous_gross_receivables')) {
                $table->decimal('previous_gross_receivables', 18, 6)->nullable()->after('excess_to_advance_amount');
                $table->decimal('remaining_gross_receivables', 18, 6)->nullable()->after('previous_gross_receivables');
                $table->decimal('previous_available_advances', 18, 6)->nullable()->after('remaining_gross_receivables');
                $table->decimal('remaining_available_advances', 18, 6)->nullable()->after('previous_available_advances');
            }
        });

        Schema::table('grocery_customer_collection_allocations', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_customer_collection_allocations', 'previous_remaining_amount')) {
                $table->decimal('previous_remaining_amount', 18, 6)->nullable()->after('allocated_amount');
                $table->decimal('after_remaining_amount', 18, 6)->nullable()->after('previous_remaining_amount');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_customer_collections', function (Blueprint $table) {
            $cols = array_filter([
                'previous_gross_receivables',
                'remaining_gross_receivables',
                'previous_available_advances',
                'remaining_available_advances',
            ], fn (string $c) => Schema::hasColumn('grocery_customer_collections', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('grocery_customer_collection_allocations', function (Blueprint $table) {
            $cols = array_filter([
                'previous_remaining_amount',
                'after_remaining_amount',
            ], fn (string $c) => Schema::hasColumn('grocery_customer_collection_allocations', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
