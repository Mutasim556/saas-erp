<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->string('short_name', 30);
            $table->string('short_name_bn', 30)->nullable();
            $table->string('code', 40);
            $table->string('unit_type', 30)->default('count');
            $table->boolean('allow_decimal')->default(false);
            $table->unsignedTinyInteger('decimal_precision')->default(0);
            $table->boolean('is_base_unit')->default(false);
            $table->text('description')->nullable();
            $table->string('color', 30)->nullable();
            $table->string('status', 20)->default('active');
            $table->integer('sort_order')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code']);
            $table->unique(['business_id', 'short_name']);
            $table->index(['business_id', 'status']);
            $table->index(['business_id', 'unit_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_units');
    }
};
