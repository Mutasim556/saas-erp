<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->string('pricing_mode', 20)->default('automatic')->after('customer_id');
        });

        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->unsignedBigInteger('pricing_policy_id')->nullable()->after('pricing_tier');
            $table->decimal('original_unit_price', 18, 6)->nullable()->after('unit_price');
            $table->boolean('is_price_overridden')->default(false)->after('original_unit_price');
            $table->string('override_reason', 255)->nullable()->after('is_price_overridden');
            $table->unsignedBigInteger('override_by')->nullable()->after('override_reason');
            $table->timestamp('override_at')->nullable()->after('override_by');
            $table->decimal('minimum_quantity_applied', 18, 6)->nullable()->after('override_at');
            $table->decimal('minimum_selling_price', 18, 4)->nullable()->after('minimum_quantity_applied');
        });
    }

    public function down(): void
    {
        Schema::table('grocery_pos_draft_items', function (Blueprint $table) {
            $table->dropColumn([
                'pricing_policy_id',
                'original_unit_price',
                'is_price_overridden',
                'override_reason',
                'override_by',
                'override_at',
                'minimum_quantity_applied',
                'minimum_selling_price',
            ]);
        });

        Schema::table('grocery_pos_drafts', function (Blueprint $table) {
            $table->dropColumn('pricing_mode');
        });
    }
};
