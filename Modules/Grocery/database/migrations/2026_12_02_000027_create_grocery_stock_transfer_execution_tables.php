<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasColumn('grocery_stock_transfers', 'physical_status')) {
            Schema::table('grocery_stock_transfers', function (Blueprint $table) {
                $table->string('physical_status', 40)->default('not_dispatched')->after('document_status');
                $table->string('reconciliation_status', 40)->default('none')->after('physical_status');
                $table->index(['business_id', 'physical_status'], 'gst_biz_phys_status_idx');
            });
        }

        if (! Schema::hasTable('grocery_stock_transfer_dispatches')) {
            Schema::create('grocery_stock_transfer_dispatches', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->string('dispatch_number', 50);
            $table->unsignedBigInteger('source_warehouse_id');
            $table->unsignedBigInteger('destination_warehouse_id');
            $table->string('status', 30)->default('draft'); // draft, posted, cancelled
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamp('dispatched_at')->nullable();
            $table->timestamp('expected_arrival_at')->nullable();
            $table->unsignedBigInteger('dispatched_by')->nullable();
            $table->string('transport_method', 60)->nullable();
            $table->string('vehicle_reference', 100)->nullable();
            $table->string('driver_name', 120)->nullable();
            $table->string('driver_contact', 60)->nullable();
            $table->string('delivery_reference', 100)->nullable();
            $table->text('notes')->nullable();
            $table->decimal('total_dispatched_quantity', 18, 6)->default(0);
            $table->decimal('total_allocated_cost', 18, 4)->default(0);
            $table->timestamps();

            $table->unique(['business_id', 'dispatch_number'], 'gstd_biz_num_uniq');
            $table->unique(['business_id', 'idempotency_key'], 'gstd_biz_idem_uniq');
            $table->index(['business_id', 'status'], 'gstd_biz_status_idx');
        });
        }

        Schema::dropIfExists('grocery_stock_transfer_dispatch_items');
        Schema::create('grocery_stock_transfer_dispatch_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('dispatch_id')->constrained('grocery_stock_transfer_dispatches')->cascadeOnDelete();
            $table->unsignedBigInteger('stock_transfer_item_id');
            $table->foreign('stock_transfer_item_id', 'gstdi_sti_fk')->references('id')->on('grocery_stock_transfer_items')->cascadeOnDelete();
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->decimal('dispatched_quantity', 18, 6);
            $table->decimal('base_quantity', 18, 6);
            $table->decimal('allocated_unit_cost', 18, 6)->default(0);
            $table->decimal('allocated_total_cost', 18, 4)->default(0);
            $table->string('valuation_method', 30)->default('fifo');
            $table->unsignedBigInteger('stock_movement_id')->nullable();
            $table->timestamps();

            $table->index(['dispatch_id', 'variant_id'], 'gstdi_disp_var_idx');
        });

        Schema::create('grocery_stock_in_transit_custodies', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->foreignId('dispatch_id')->constrained('grocery_stock_transfer_dispatches')->cascadeOnDelete();
            $table->foreignId('dispatch_item_id')->constrained('grocery_stock_transfer_dispatch_items')->cascadeOnDelete();
            $table->unsignedBigInteger('source_warehouse_id');
            $table->unsignedBigInteger('destination_warehouse_id');
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->date('expiry_date')->nullable();
            $table->decimal('dispatched_quantity', 18, 6);
            $table->decimal('remaining_quantity', 18, 6);
            $table->decimal('allocated_carrying_value', 18, 4);
            $table->decimal('remaining_carrying_value', 18, 4);
            $table->string('custody_status', 30)->default('in_transit'); // in_transit, partially_received, closed, returned
            $table->timestamps();

            $table->index(['business_id', 'custody_status'], 'gsitc_biz_status_idx');
            $table->index(['destination_warehouse_id', 'custody_status'], 'gsitc_dest_status_idx');
        });

        Schema::create('grocery_stock_transfer_receipts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->foreignId('dispatch_id')->constrained('grocery_stock_transfer_dispatches')->cascadeOnDelete();
            $table->string('receipt_number', 50);
            $table->unsignedBigInteger('destination_warehouse_id');
            $table->string('status', 30)->default('draft'); // draft, posted
            $table->string('idempotency_key', 100)->nullable();
            $table->timestamp('received_at')->nullable();
            $table->unsignedBigInteger('received_by')->nullable();
            $table->text('notes')->nullable();
            $table->decimal('total_saleable_quantity', 18, 6)->default(0);
            $table->decimal('total_restricted_quantity', 18, 6)->default(0);
            $table->decimal('total_missing_quantity', 18, 6)->default(0);
            $table->decimal('total_allocated_cost', 18, 4)->default(0);
            $table->timestamps();

            $table->unique(['business_id', 'receipt_number'], 'gstr_biz_num_uniq');
            $table->unique(['business_id', 'idempotency_key'], 'gstr_biz_idem_uniq');
        });

        Schema::create('grocery_stock_transfer_receipt_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('receipt_id')->constrained('grocery_stock_transfer_receipts')->cascadeOnDelete();
            $table->foreignId('custody_id')->constrained('grocery_stock_in_transit_custodies')->cascadeOnDelete();
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->decimal('saleable_quantity', 18, 6)->default(0);
            $table->decimal('damaged_quantity', 18, 6)->default(0);
            $table->decimal('expired_quantity', 18, 6)->default(0);
            $table->decimal('quarantined_quantity', 18, 6)->default(0);
            $table->decimal('missing_quantity', 18, 6)->default(0);
            $table->decimal('allocated_carrying_value', 18, 4)->default(0);
            $table->unsignedBigInteger('stock_movement_id')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('grocery_stock_transfer_discrepancies', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id');
            $table->foreignId('stock_transfer_id')->constrained('grocery_stock_transfers')->cascadeOnDelete();
            $table->foreignId('dispatch_id')->constrained('grocery_stock_transfer_dispatches')->cascadeOnDelete();
            $table->foreignId('receipt_id')->nullable()->constrained('grocery_stock_transfer_receipts')->nullOnDelete();
            $table->unsignedBigInteger('variant_id');
            $table->unsignedBigInteger('batch_id')->nullable();
            $table->string('discrepancy_type', 30); // missing, damaged, expired, quarantined, excess
            $table->decimal('quantity', 18, 6);
            $table->decimal('carrying_value', 18, 4)->default(0);
            $table->string('investigation_status', 40)->default('awaiting_investigation');
            // awaiting_investigation, recovered_at_destination, confirmed_in_transit, recovered_at_source, damaged_confirmed, confirmed_loss_pending, resolved
            $table->unsignedBigInteger('reported_by')->nullable();
            $table->timestamp('reported_at')->nullable();
            $table->unsignedBigInteger('resolved_by')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->text('reason')->nullable();
            $table->text('resolution_notes')->nullable();
            $table->timestamps();

            $table->index(['business_id', 'investigation_status'], 'gstd_disc_status_idx');
        });

        Schema::create('grocery_transfer_restricted_stock_balances', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id');
                $table->unsignedBigInteger('warehouse_id');
                $table->unsignedBigInteger('variant_id');
                $table->unsignedBigInteger('batch_id')->nullable();
                $table->string('condition_type', 30); // damaged, expired, quarantined
                $table->decimal('quantity', 18, 6)->default(0);
                $table->decimal('carrying_value', 18, 4)->default(0);
                $table->string('source_reference', 100)->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();

            $table->index(['business_id', 'warehouse_id', 'condition_type'], 'gtrsb_biz_wh_cond_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_restricted_stock_balances');
        Schema::dropIfExists('grocery_stock_transfer_discrepancies');
        Schema::dropIfExists('grocery_stock_transfer_receipt_items');
        Schema::dropIfExists('grocery_stock_transfer_receipts');
        Schema::dropIfExists('grocery_stock_in_transit_custodies');
        Schema::dropIfExists('grocery_stock_transfer_dispatch_items');
        Schema::dropIfExists('grocery_stock_transfer_dispatches');

        Schema::table('grocery_stock_transfers', function (Blueprint $table) {
            $table->dropIndex('gst_biz_phys_status_idx');
            $table->dropColumn(['physical_status', 'reconciliation_status']);
        });
    }
};
