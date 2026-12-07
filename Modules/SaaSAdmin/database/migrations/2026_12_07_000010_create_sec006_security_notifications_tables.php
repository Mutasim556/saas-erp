<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_security_notification_rules')) {
            Schema::create('platform_security_notification_rules', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120);
                $table->text('description')->nullable();
                $table->string('event_category', 80)->default('all');
                $table->string('min_severity', 30)->default('medium');
                $table->string('outcome', 40)->default('any');
                $table->string('actor_type', 40)->default('any');
                $table->unsignedInteger('min_attempt_count')->default(1);
                $table->unsignedInteger('time_window_minutes')->default(5);
                $table->json('channels')->nullable();
                $table->string('recipient_group', 80)->default('Platform Owner');
                $table->string('attachment_mode', 40)->default('link_only');
                $table->unsignedInteger('cooldown_minutes')->default(15);
                $table->unsignedInteger('escalation_threshold')->default(10);
                $table->boolean('is_enabled')->default(true);
                $table->unsignedInteger('version')->default(1);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_security_notification_recipients')) {
            Schema::create('platform_security_notification_recipients', function (Blueprint $table) {
                $table->id();
                $table->string('group_name', 80)->default('Platform Owner');
                $table->string('name', 120);
                $table->string('email', 190);
                $table->boolean('is_verified')->default(false);
                $table->timestamp('verified_at')->nullable();
                $table->boolean('is_enabled')->default(true);
                $table->json('event_categories')->nullable();
                $table->string('min_severity', 30)->default('high');
                $table->json('channels')->nullable();
                $table->string('summary_frequency', 30)->default('none');
                $table->timestamps();
                $table->unique(['group_name', 'email'], 'sec_notif_recip_group_email_uq');
            });
        }

        if (! Schema::hasTable('platform_security_email_providers')) {
            Schema::create('platform_security_email_providers', function (Blueprint $table) {
                $table->id();
                $table->string('display_name', 120)->default('Primary SMTP');
                $table->string('driver', 40)->default('smtp');
                $table->string('host', 190)->default('127.0.0.1');
                $table->unsignedInteger('port')->default(1025);
                $table->string('encryption', 20)->nullable();
                $table->string('username', 190)->nullable();
                $table->text('password_encrypted')->nullable();
                $table->string('from_name', 120)->default('SaaS ERP Security');
                $table->string('from_email', 190)->default('security@localhost');
                $table->string('reply_to', 190)->nullable();
                $table->unsignedInteger('timeout_seconds')->default(10);
                $table->boolean('is_enabled')->default(true);
                $table->timestamp('last_tested_at')->nullable();
                $table->string('last_test_status', 40)->nullable();
                $table->text('last_test_message')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_security_email_templates')) {
            Schema::create('platform_security_email_templates', function (Blueprint $table) {
                $table->id();
                $table->string('key', 80)->unique();
                $table->string('name', 120);
                $table->string('event_category', 80)->default('all');
                $table->string('language', 20)->default('en');
                $table->string('subject_template', 255);
                $table->string('header_title', 160);
                $table->string('subtitle', 255)->nullable();
                $table->string('header_gradient', 160)->default('linear-gradient(120deg, #172554, #3730A3, #6366F1)');
                $table->string('accent_color', 30)->default('#6366F1');
                $table->string('button_label', 80)->default('View Incident');
                $table->text('footer_text')->nullable();
                $table->boolean('show_account_details')->default(true);
                $table->boolean('show_network_details')->default(true);
                $table->boolean('show_recommended_actions')->default(true);
                $table->boolean('show_screenshot')->default(false);
                $table->boolean('is_published')->default(true);
                $table->unsignedInteger('version')->default(1);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_security_notifications')) {
            Schema::create('platform_security_notifications', function (Blueprint $table) {
                $table->id();
                $table->string('notification_reference', 40)->unique();
                $table->unsignedBigInteger('incident_id')->nullable()->index();
                $table->string('incident_reference', 40)->nullable()->index();
                $table->unsignedBigInteger('recipient_admin_id')->nullable()->index();
                $table->unsignedBigInteger('rule_id')->nullable();
                $table->string('category', 80)->index();
                $table->string('severity', 30)->index();
                $table->string('title', 200);
                $table->text('summary')->nullable();
                $table->string('channel', 40)->default('admin_panel')->index();
                $table->string('delivery_status', 40)->default('pending')->index();
                $table->timestamp('read_at')->nullable()->index();
                $table->json('payload')->nullable();
                $table->string('idempotency_key', 128)->unique();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_security_notification_deliveries')) {
            Schema::create('platform_security_notification_deliveries', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('notification_id')->nullable()->index();
                $table->unsignedBigInteger('incident_id')->nullable()->index();
                $table->string('recipient_email', 190)->nullable();
                $table->string('channel', 40)->default('email');
                $table->string('template_key', 80)->nullable();
                $table->unsignedInteger('template_version')->default(1);
                $table->string('status', 40)->default('pending')->index();
                $table->unsignedInteger('attempts')->default(0);
                $table->text('last_error')->nullable();
                $table->timestamp('sent_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_security_notification_settings')) {
            Schema::create('platform_security_notification_settings', function (Blueprint $table) {
                $table->id();
                $table->string('key', 80)->unique();
                $table->json('value')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_security_notification_settings');
        Schema::dropIfExists('platform_security_notification_deliveries');
        Schema::dropIfExists('platform_security_notifications');
        Schema::dropIfExists('platform_security_email_templates');
        Schema::dropIfExists('platform_security_email_providers');
        Schema::dropIfExists('platform_security_notification_recipients');
        Schema::dropIfExists('platform_security_notification_rules');
    }
};
