<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_product_variants', function (Blueprint $table) {
            $table->string('sku', 100)->nullable()->after('code');
            $table->timestamp('sku_assigned_at')->nullable()->after('sku');
            $table->foreignId('sku_assigned_by')->nullable()->after('sku_assigned_at')->constrained('users')->nullOnDelete();

            $table->unique(['business_id', 'sku'], 'gpv_business_sku_unique');
        });

        Schema::create('grocery_sku_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->unique()->constrained('businesses')->cascadeOnDelete();
            $table->boolean('auto_generate')->default(true);
            $table->boolean('allow_manual_override')->default(true);
            $table->string('template', 120)->default('SKU-{SEQ}');
            $table->string('prefix', 20)->nullable();
            $table->string('separator', 5)->default('-');
            $table->unsignedTinyInteger('sequence_padding')->default(6);
            $table->unsignedBigInteger('next_sequence')->default(1);
            $table->timestamps();
        });

        Schema::create('grocery_sku_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->cascadeOnDelete();
            $table->string('previous_sku', 100);
            $table->string('new_sku', 100);
            $table->string('reason', 255)->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'previous_sku'], 'gsh_business_prev_sku_unique');
            $table->index(['business_id', 'variant_id'], 'gsh_business_variant_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_sku_histories');
        Schema::dropIfExists('grocery_sku_settings');

        Schema::table('grocery_product_variants', function (Blueprint $table) {
            $table->dropUnique('gpv_business_sku_unique');
            $table->dropForeign(['sku_assigned_by']);
            $table->dropColumn(['sku', 'sku_assigned_at', 'sku_assigned_by']);
        });
    }
};
