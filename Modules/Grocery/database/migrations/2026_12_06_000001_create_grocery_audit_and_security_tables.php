<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('grocery_audit_logs')) {
            Schema::create('grocery_audit_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                $table->unsignedBigInteger('actor_id')->nullable()->index();
                $table->string('actor_name')->nullable();
                $table->string('module');
                $table->string('action');
                $table->string('resource_type')->nullable();
                $table->unsignedBigInteger('resource_id')->nullable();
                $table->string('document_ref')->nullable();
                $table->string('result')->default('success');
                $table->json('before_values')->nullable();
                $table->json('after_values')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('grocery_login_events')) {
            Schema::create('grocery_login_events', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->nullable()->index();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('identifier')->nullable();
                $table->string('result')->default('success');
                $table->string('ip_address', 45)->nullable();
                $table->string('user_agent')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('grocery_security_settings')) {
            Schema::create('grocery_security_settings', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->unique();
                $table->integer('max_login_attempts')->default(5);
                $table->integer('session_timeout_minutes')->default(120);
                $table->boolean('require_strong_password')->default(true);
                $table->boolean('notify_on_new_session')->default(false);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_security_settings');
        Schema::dropIfExists('grocery_login_events');
        Schema::dropIfExists('grocery_audit_logs');
    }
};
