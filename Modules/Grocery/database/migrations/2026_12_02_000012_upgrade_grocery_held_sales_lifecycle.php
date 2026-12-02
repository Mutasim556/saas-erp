<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_held_sales', function (Blueprint $table) {
            $table->unsignedBigInteger('warehouse_id')->nullable()->after('shop_id');
            $table->string('draft_reference', 64)->nullable()->after('hold_number');
            $table->string('customer_phone', 32)->nullable()->after('customer_name');
            $table->unsignedBigInteger('original_cashier_id')->nullable()->after('held_by');
            $table->unsignedBigInteger('resumed_by')->nullable()->after('original_cashier_id');
            $table->unsignedBigInteger('cancelled_by')->nullable()->after('resumed_at');
            $table->timestamp('cancelled_at')->nullable()->after('cancelled_by');
            $table->string('cancel_reason', 255)->nullable()->after('cancelled_at');
            $table->timestamp('expires_at')->nullable()->after('cancel_reason');
            $table->unsignedBigInteger('sale_invoice_id')->nullable()->after('expires_at');
            $table->unsignedInteger('version')->default(1)->after('sale_invoice_id');
            $table->string('status', 32)->default('held')->change();
        });

        Schema::create('grocery_held_sale_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('held_sale_id')->index();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 64);
            $table->string('notes', 500)->nullable();
            $table->json('metadata_json')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_held_sale_audit_logs');
        Schema::table('grocery_held_sales', function (Blueprint $table) {
            $table->dropColumn([
                'warehouse_id',
                'draft_reference',
                'customer_phone',
                'original_cashier_id',
                'resumed_by',
                'cancelled_by',
                'cancelled_at',
                'cancel_reason',
                'expires_at',
                'sale_invoice_id',
                'version',
            ]);
        });
    }
};
