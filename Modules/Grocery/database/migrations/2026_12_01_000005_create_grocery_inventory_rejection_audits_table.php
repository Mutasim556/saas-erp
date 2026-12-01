<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_inventory_rejection_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gira_business_fk')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users', 'id', 'gira_actor_fk')->nullOnDelete();
            $table->foreignId('warehouse_id')->nullable()->constrained('warehouses', 'id', 'gira_warehouse_fk')->nullOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('grocery_product_variants', 'id', 'gira_variant_fk')->nullOnDelete();
            $table->string('operation_type', 40);
            $table->decimal('requested_quantity', 18, 6)->default('0.000000');
            $table->string('error_code', 60);
            $table->text('rejection_reason');
            $table->string('source_reference', 120)->nullable();
            $table->timestamps();

            $table->index(['business_id', 'created_at'], 'gira_business_created_idx');
            $table->index(['business_id', 'error_code'], 'gira_business_code_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_inventory_rejection_audits');
    }
};
