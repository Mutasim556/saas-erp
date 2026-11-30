<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_brands', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->restrictOnDelete();
            $table->string('name');
            $table->string('name_bn')->nullable();
            $table->string('code', 50);
            $table->string('slug');
            $table->string('manufacturer')->nullable();
            $table->string('country_code', 2)->nullable();
            $table->string('website')->nullable();
            $table->string('logo')->nullable();
            $table->string('color', 30)->nullable();
            $table->text('description')->nullable();
            $table->integer('sort_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'code']);
            $table->unique(['business_id', 'slug']);
            $table->index(['business_id', 'status']);
            $table->index(['business_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_brands');
    }
};
