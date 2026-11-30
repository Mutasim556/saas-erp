<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_unit_conversions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('from_unit_id')->constrained('grocery_units')->cascadeOnDelete();
            $table->foreignId('to_unit_id')->constrained('grocery_units')->cascadeOnDelete();
            $table->decimal('numerator', 24, 8);
            $table->decimal('denominator', 24, 8)->default(1);
            $table->string('conversion_type', 20)->default('custom');
            $table->boolean('is_system_defined')->default(false);
            $table->text('description')->nullable();
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'from_unit_id', 'to_unit_id'], 'guc_business_from_to_unique');
            $table->index(['business_id', 'status'], 'guc_business_status_idx');
            $table->index(['business_id', 'conversion_type'], 'guc_business_type_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_unit_conversions');
    }
};
