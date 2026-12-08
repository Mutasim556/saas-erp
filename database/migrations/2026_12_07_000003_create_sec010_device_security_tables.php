<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('security_device_settings')) {
            Schema::create('security_device_settings', function (Blueprint $table) {
                $table->id();
                $table->string('global_mode', 40)->default('recognition_only');
                $table->unsignedInteger('trust_duration_days')->default(30);
                $table->unsignedInteger('max_devices_per_account')->default(5);
                $table->unsignedInteger('pending_approval_ttl_minutes')->default(15);
                $table->unsignedInteger('idle_session_timeout_minutes')->default(120);
                $table->unsignedInteger('concurrent_session_limit')->default(5);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_trusted_devices')) {
            Schema::create('security_trusted_devices', function (Blueprint $table) {
                $table->id();
                $table->string('device_ref', 40)->unique();
                $table->string('device_name', 140);
                $table->string('account_type', 30)->default('user');
                $table->unsignedBigInteger('account_id')->index();
                $table->string('account_name', 140)->nullable();
                $table->unsignedBigInteger('business_id')->nullable()->index();
                $table->string('token_hash', 128)->nullable()->index();
                $table->string('browser_family', 60)->nullable();
                $table->string('os_family', 60)->nullable();
                $table->string('device_type', 30)->default('desktop');
                $table->string('source_ip', 64)->nullable();
                $table->string('trust_status', 30)->default('pending_approval')->index();
                $table->timestamp('trust_expires_at')->nullable()->index();
                $table->timestamp('last_verified_at')->nullable();
                $table->timestamp('revoked_at')->nullable();
                $table->unsignedBigInteger('revoked_by')->nullable();
                $table->string('revoke_reason', 255)->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_pos_terminals')) {
            Schema::create('security_pos_terminals', function (Blueprint $table) {
                $table->id();
                $table->string('terminal_ref', 40)->unique();
                $table->string('terminal_name', 140);
                $table->unsignedBigInteger('business_id')->nullable()->index();
                $table->unsignedBigInteger('shop_id')->nullable();
                $table->string('category', 40)->default('desktop_pos');
                $table->string('approval_status', 30)->default('approved');
                $table->timestamp('trust_expires_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_business_device_policies')) {
            Schema::create('security_business_device_policies', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->unique();
                $table->string('policy_mode', 40)->default('any_verified');
                $table->unsignedInteger('max_devices')->default(5);
                $table->unsignedInteger('trust_duration_days')->default(30);
                $table->unsignedInteger('concurrent_sessions')->default(3);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('security_business_device_policies');
        Schema::dropIfExists('security_pos_terminals');
        Schema::dropIfExists('security_trusted_devices');
        Schema::dropIfExists('security_device_settings');
    }
};
