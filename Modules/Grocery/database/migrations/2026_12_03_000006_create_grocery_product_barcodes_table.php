<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('grocery_product_barcodes')) {
            Schema::create('grocery_product_barcodes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('variant_id')->index();
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->string('barcode', 100);
                $table->string('format', 30)->default('CODE128');
                $table->boolean('is_primary')->default(true);
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->unique(['business_id', 'barcode'], 'grocery_pb_biz_barcode_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_product_barcodes');
    }
};
