<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('cloudflare_connections')) {
            Schema::create('cloudflare_connections', function (Blueprint $table) {
                $table->id();
                $table->string('environment', 20)->default('local');
                $table->string('account_id', 80)->nullable();
                $table->string('zone_id', 80)->nullable();
                $table->string('domain_name', 160)->nullable();
                $table->text('api_token_encrypted')->nullable();
                $table->string('plan_name', 40)->default('Free');
                $table->unsignedInteger('custom_rules_quota')->default(5);
                $table->unsignedInteger('rate_limit_quota')->default(1);
                $table->string('status', 50)->default('not_configured');
                $table->boolean('proxy_verified')->default(false);
                $table->string('ssl_mode', 30)->default('full_strict');
                $table->boolean('monitoring_only')->default(true);
                $table->json('settings_json')->nullable();
                $table->timestamp('last_synced_at')->nullable();
                $table->text('last_error')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cloudflare_firewall_rules')) {
            Schema::create('cloudflare_firewall_rules', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('connection_id')->nullable()->index();
                $table->string('remote_rule_id', 80)->nullable()->index();
                $table->string('source', 30)->default('erp_managed');
                $table->string('name', 140);
                $table->string('description', 255)->nullable();
                $table->string('scope', 40)->default('zone');
                $table->text('expression');
                $table->string('action', 40)->default('block');
                $table->unsignedInteger('priority')->default(1);
                $table->boolean('is_enabled')->default(false);
                $table->boolean('is_draft')->default(true);
                $table->string('sync_status', 30)->default('draft');
                $table->timestamp('last_synced_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cloudflare_security_events')) {
            Schema::create('cloudflare_security_events', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('connection_id')->nullable()->index();
                $table->string('cf_event_ref', 120)->unique();
                $table->string('ray_id', 60)->nullable()->index();
                $table->string('zone_id', 80)->nullable();
                $table->string('source_ip', 64)->nullable()->index();
                $table->string('country_code', 8)->nullable();
                $table->string('request_path', 255)->nullable();
                $table->string('http_method', 16)->nullable();
                $table->string('rule_ref', 100)->nullable();
                $table->string('security_action', 40)->default('block');
                $table->string('detection_service', 60)->default('Cloudflare Edge');
                $table->boolean('is_sampled')->default(true);
                $table->timestamp('occurred_at')->nullable()->index();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cloudflare_sync_logs')) {
            Schema::create('cloudflare_sync_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('connection_id')->nullable()->index();
                $table->string('sync_type', 30)->default('manual');
                $table->string('status', 30)->default('success');
                $table->unsignedInteger('imported_count')->default(0);
                $table->unsignedInteger('duplicate_count')->default(0);
                $table->unsignedInteger('drift_count')->default(0);
                $table->text('error_message')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cloudflare_sync_logs');
        Schema::dropIfExists('cloudflare_security_events');
        Schema::dropIfExists('cloudflare_firewall_rules');
        Schema::dropIfExists('cloudflare_connections');
    }
};
