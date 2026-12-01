<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_purchase_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('grocery_purchase_invoices', 'posting_idempotency_key')) {
                $table->string('posting_idempotency_key', 120)->nullable()->unique()->after('document_status');
            }
            if (! Schema::hasColumn('grocery_purchase_invoices', 'posting_reference')) {
                $table->string('posting_reference', 64)->nullable()->after('posting_idempotency_key');
            }
            if (! Schema::hasColumn('grocery_purchase_invoices', 'received_at')) {
                $table->timestamp('received_at')->nullable()->after('posting_reference');
            }
            if (! Schema::hasColumn('grocery_purchase_invoices', 'posted_at')) {
                $table->timestamp('posted_at')->nullable()->after('received_at');
            }
            if (! Schema::hasColumn('grocery_purchase_invoices', 'posted_by')) {
                $table->unsignedBigInteger('posted_by')->nullable()->after('posted_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grocery_purchase_invoices', function (Blueprint $table) {
            if (Schema::hasColumn('grocery_purchase_invoices', 'posting_idempotency_key')) {
                $table->dropUnique(['posting_idempotency_key']);
                $table->dropColumn('posting_idempotency_key');
            }
            foreach (['posting_reference', 'received_at', 'posted_at', 'posted_by'] as $col) {
                if (Schema::hasColumn('grocery_purchase_invoices', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
