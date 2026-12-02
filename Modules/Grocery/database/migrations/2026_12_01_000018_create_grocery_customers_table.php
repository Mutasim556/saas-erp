<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcus_business_fk')->cascadeOnDelete();
            $table->string('customer_code', 50);
            $table->string('customer_type', 30)->default('retail');
            $table->boolean('is_walk_in')->default(false);
            $table->string('name', 180);
            $table->string('name_bn', 180)->nullable();
            $table->string('primary_phone', 40)->nullable();
            $table->string('alternative_phone', 40)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('national_id', 60)->nullable();
            $table->date('date_of_birth')->nullable();
            $table->string('gender', 20)->nullable();
            $table->string('address_line', 500)->nullable();
            $table->string('district', 100)->nullable();
            $table->string('area', 120)->nullable();
            $table->string('postal_code', 20)->nullable();
            $table->string('tax_id', 100)->nullable();
            $table->boolean('allow_credit')->default(false);
            $table->decimal('credit_limit', 18, 6)->nullable();
            $table->unsignedInteger('credit_period_days')->nullable();
            $table->string('status', 20)->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users', 'id', 'gcus_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gcus_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'customer_code'], 'gcus_business_code_unique');
            $table->unique(['business_id', 'primary_phone'], 'gcus_business_phone_unique');
            $table->index(['business_id', 'status'], 'gcus_business_status_idx');
            $table->index(['business_id', 'is_walk_in'], 'gcus_business_walkin_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customers');
    }
};
