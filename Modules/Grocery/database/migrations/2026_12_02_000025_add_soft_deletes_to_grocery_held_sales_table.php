<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_held_sales', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_held_sales', 'deleted_at')) {
                $table->softDeletes();
                $table->unsignedBigInteger('deleted_by')->nullable()->after('deleted_at');
                $table->string('delete_reason', 500)->nullable()->after('deleted_by');
                $table->string('previous_status', 40)->nullable()->after('delete_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_held_sales', function (Blueprint $table) {
            $cols = array_filter([
                'deleted_at',
                'deleted_by',
                'delete_reason',
                'previous_status',
            ], fn (string $c) => Schema::hasColumn('grocery_held_sales', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
