<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('grocery_roles')) {
            Schema::create('grocery_roles', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->string('name');
                $table->string('slug');
                $table->text('description')->nullable();
                $table->boolean('is_system')->default(false);
                $table->json('permissions')->nullable();
                $table->timestamps();
                $table->unique(['business_id', 'slug']);
            });
        }

        if (!Schema::hasTable('grocery_employees')) {
            Schema::create('grocery_employees', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->unsignedBigInteger('role_id')->nullable()->index();
                $table->string('employee_code');
                $table->string('name');
                $table->string('mobile')->nullable();
                $table->string('email')->nullable();
                $table->string('designation')->nullable();
                $table->string('department')->nullable();
                $table->string('employment_type')->default('full_time');
                $table->date('joining_date')->nullable();
                $table->unsignedBigInteger('primary_shop_id')->nullable();
                $table->boolean('login_enabled')->default(false);
                $table->string('status')->default('active');
                $table->timestamps();
                $table->unique(['business_id', 'employee_code']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_employees');
        Schema::dropIfExists('grocery_roles');
    }
};
