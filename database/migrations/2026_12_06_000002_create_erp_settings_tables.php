<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('erp_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('scope_type', 20)->default('business'); // business, shop, warehouse, user
            $table->unsignedBigInteger('scope_id')->nullable();
            $table->string('category', 40)->index();
            $table->string('key', 100)->index();
            $table->string('value_type', 20)->default('string'); // string, integer, float, boolean, json
            $table->text('value')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'scope_type', 'scope_id', 'key'], 'erp_settings_scope_key_unique');
        });

        Schema::create('erp_setting_audits', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('scope_type', 20)->default('business');
            $table->unsignedBigInteger('scope_id')->nullable();
            $table->string('category', 40)->index();
            $table->string('key', 100)->index();
            $table->text('previous_value')->nullable();
            $table->text('new_value')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('erp_setting_audits');
        Schema::dropIfExists('erp_settings');
    }
};
