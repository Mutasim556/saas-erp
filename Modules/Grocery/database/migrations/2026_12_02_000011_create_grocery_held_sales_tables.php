<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_held_sales', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('shop_id')->index();
            $table->unsignedBigInteger('customer_id')->nullable()->index();
            $table->string('hold_number', 64)->index();
            $table->string('hold_note', 255)->nullable();
            $table->string('customer_name', 191)->nullable();
            $table->enum('pricing_mode', ['retail', 'wholesale'])->default('retail');
            $table->unsignedInteger('items_count')->default(0);
            $table->decimal('estimated_total', 14, 2)->default(0.00);
            $table->json('cart_snapshot_json');
            $table->enum('status', ['held', 'resumed', 'discarded'])->default('held')->index();
            $table->unsignedBigInteger('held_by')->nullable();
            $table->timestamp('held_at')->nullable();
            $table->timestamp('resumed_at')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'hold_number'], 'grocery_held_sales_biz_num_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_held_sales');
    }
};
