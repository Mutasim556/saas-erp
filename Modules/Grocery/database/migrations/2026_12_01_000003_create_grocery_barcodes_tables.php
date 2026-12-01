<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_barcodes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->cascadeOnDelete();
            $table->foreignId('variant_unit_id')->constrained('grocery_variant_units')->cascadeOnDelete();
            $table->string('barcode', 100);
            $table->string('symbology', 20)->default('code128');
            $table->string('source', 20)->default('internal');
            $table->boolean('is_primary')->default(false);
            $table->string('status', 20)->default('active');
            $table->text('description')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'barcode'], 'gb_business_barcode_unique');
            $table->index(['business_id', 'variant_id'], 'gb_business_variant_idx');
            $table->index(['business_id', 'status'], 'gb_business_status_idx');
        });

        Schema::create('grocery_barcode_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->unique()->constrained('businesses')->cascadeOnDelete();
            $table->string('prefix', 20)->default('INT');
            $table->unsignedTinyInteger('sequence_padding')->default(8);
            $table->string('default_symbology', 20)->default('code128');
            $table->boolean('auto_generate')->default(true);
            $table->unsignedBigInteger('next_sequence')->default(1);
            $table->timestamps();
        });

        Schema::create('grocery_barcode_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('barcode_id')->constrained('grocery_barcodes')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->cascadeOnDelete();
            $table->string('previous_barcode', 100);
            $table->string('new_barcode', 100);
            $table->string('reason', 255)->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'previous_barcode'], 'gbh_business_prev_barcode_unique');
            $table->index(['business_id', 'variant_id'], 'gbh_business_variant_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_barcode_histories');
        Schema::dropIfExists('grocery_barcode_settings');
        Schema::dropIfExists('grocery_barcodes');
    }
};
