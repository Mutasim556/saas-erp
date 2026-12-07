<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('security_auto_blocking_settings')) {
            Schema::create('security_auto_blocking_settings', function (Blueprint $table) {
                $table->id();
                $table->string('operating_mode', 40)->default('monitor_only');
                $table->unsignedInteger('default_window_minutes')->default(5);
                $table->unsignedInteger('default_duration_minutes')->default(30);
                $table->unsignedInteger('max_duration_minutes')->default(1440);
                $table->boolean('escalation_enabled')->default(true);
                $table->boolean('localhost_monitor_only')->default(true);
                $table->boolean('cloudflare_sync_enabled')->default(false);
                $table->json('settings_json')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_blocking_rules')) {
            Schema::create('security_blocking_rules', function (Blueprint $table) {
                $table->id();
                $table->string('name', 140);
                $table->string('description', 255)->nullable();
                $table->unsignedInteger('priority')->default(10);
                $table->boolean('is_enabled')->default(false);
                $table->string('event_category', 60);
                $table->string('min_severity', 20)->default('high');
                $table->string('scope', 40)->default('platform');
                $table->unsignedInteger('attempt_threshold')->default(3);
                $table->unsignedInteger('window_minutes')->default(5);
                $table->unsignedInteger('initial_duration_minutes')->default(30);
                $table->unsignedInteger('max_duration_minutes')->default(1440);
                $table->string('escalation_profile', 30)->default('standard');
                $table->boolean('is_default_template')->default(false);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_ip_restrictions')) {
            Schema::create('security_ip_restrictions', function (Blueprint $table) {
                $table->id();
                $table->string('restriction_ref', 40)->unique();
                $table->string('ip_or_cidr', 64)->index();
                $table->string('restriction_source', 20)->default('automatic');
                $table->unsignedBigInteger('rule_id')->nullable()->index();
                $table->string('rule_name', 140)->nullable();
                $table->string('reason', 255);
                $table->string('scope', 40)->default('platform');
                $table->unsignedInteger('escalation_level')->default(1);
                $table->unsignedInteger('attempt_count')->default(0);
                $table->string('status', 20)->default('active')->index();
                $table->boolean('is_permanent')->default(false);
                $table->timestamp('started_at')->nullable();
                $table->timestamp('expires_at')->nullable()->index();
                $table->timestamp('released_at')->nullable();
                $table->unsignedBigInteger('released_by')->nullable();
                $table->string('cf_sync_status', 30)->default('not_configured');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_ip_whitelist')) {
            Schema::create('security_ip_whitelist', function (Blueprint $table) {
                $table->id();
                $table->string('name', 140);
                $table->string('ip_or_cidr', 64)->index();
                $table->string('scope', 40)->default('platform');
                $table->string('reason', 255);
                $table->boolean('is_active')->default(true);
                $table->timestamp('expires_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('security_ip_whitelist');
        Schema::dropIfExists('security_ip_restrictions');
        Schema::dropIfExists('security_blocking_rules');
        Schema::dropIfExists('security_auto_blocking_settings');
    }
};
