<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('grocery_financial_periods')) {
            Schema::create('grocery_financial_periods', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('shop_id')->nullable()->index();
                $table->string('period_ref', 40)->unique();
                $table->string('name', 120);
                $table->string('financial_year', 40)->nullable();
                $table->string('period_type', 20)->default('monthly'); // daily | monthly | annual
                $table->date('start_date');
                $table->date('end_date');
                $table->string('status', 30)->default('open'); // open | pending_approval | closed | reopened
                $table->unsignedInteger('closing_version')->default(0);
                $table->decimal('net_sales_revenue', 16, 2)->default(0);
                $table->decimal('net_cogs', 16, 2)->default(0);
                $table->decimal('gross_profit', 16, 2)->default(0);
                $table->decimal('operating_expenses', 16, 2)->default(0);
                $table->decimal('net_profit', 16, 2)->default(0);
                $table->string('reopen_reason', 500)->nullable();
                $table->unsignedBigInteger('approved_by')->nullable();
                $table->timestamp('approved_at')->nullable();
                $table->unsignedBigInteger('closed_by')->nullable();
                $table->timestamp('closed_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grocery_financial_period_snapshots')) {
            Schema::create('grocery_financial_period_snapshots', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('financial_period_id')->index();
                $table->unsignedInteger('version');
                $table->json('snapshot_json');
                $table->unsignedBigInteger('closed_by')->nullable();
                $table->timestamp('closed_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_financial_period_snapshots');
        Schema::dropIfExists('grocery_financial_periods');
    }
};
