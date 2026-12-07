<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_admins', function (Blueprint $table) {
            if (! Schema::hasColumn('platform_admins', 'reference')) {
                $table->string('reference', 40)->nullable()->unique()->after('id');
            }
            if (! Schema::hasColumn('platform_admins', 'phone')) {
                $table->string('phone', 30)->nullable()->after('email');
            }
            if (! Schema::hasColumn('platform_admins', 'designation')) {
                $table->string('designation', 100)->nullable()->after('phone');
            }
            if (! Schema::hasColumn('platform_admins', 'preferred_language')) {
                $table->string('preferred_language', 10)->default('en')->after('designation');
            }
            if (! Schema::hasColumn('platform_admins', 'avatar_path')) {
                $table->string('avatar_path', 255)->nullable()->after('preferred_language');
            }
            if (! Schema::hasColumn('platform_admins', 'is_protected')) {
                $table->boolean('is_protected')->default(false)->after('status');
            }
            if (! Schema::hasColumn('platform_admins', 'must_change_password')) {
                $table->boolean('must_change_password')->default(false)->after('is_protected');
            }
            if (! Schema::hasColumn('platform_admins', 'invitation_status')) {
                $table->string('invitation_status', 30)->default('accepted')->after('must_change_password');
            }
        });

        if (! Schema::hasTable('platform_roles')) {
            Schema::create('platform_roles', function (Blueprint $table) {
                $table->id();
                $table->string('slug', 60)->unique();
                $table->string('name', 100);
                $table->string('description', 255)->nullable();
                $table->unsignedInteger('privilege_level')->default(10);
                $table->boolean('is_system')->default(false);
                $table->boolean('is_archived')->default(false);
                $table->json('permissions');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_admin_invitations')) {
            Schema::create('platform_admin_invitations', function (Blueprint $table) {
                $table->id();
                $table->foreignId('platform_admin_id')->constrained('platform_admins')->cascadeOnDelete();
                $table->foreignId('invited_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->string('email', 160);
                $table->string('role_slug', 60);
                $table->string('token_hash', 64)->unique();
                $table->string('status', 30)->default('pending'); // pending, accepted, expired, cancelled, delivery_failed
                $table->timestamp('expires_at');
                $table->timestamp('accepted_at')->nullable();
                $table->timestamp('cancelled_at')->nullable();
                $table->text('delivery_error')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_admin_sessions')) {
            Schema::create('platform_admin_sessions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('platform_admin_id')->constrained('platform_admins')->cascadeOnDelete();
                $table->string('session_id', 120)->index();
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->timestamp('last_activity_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->timestamp('revoked_at')->nullable();
                $table->foreignId('revoked_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->timestamps();
            });
        }

        Schema::table('platform_audit_logs', function (Blueprint $table) {
            if (! Schema::hasColumn('platform_audit_logs', 'target_admin_id')) {
                $table->unsignedBigInteger('target_admin_id')->nullable()->index()->after('admin_id');
            }
            if (! Schema::hasColumn('platform_audit_logs', 'previous_state')) {
                $table->json('previous_state')->nullable()->after('details');
            }
            if (! Schema::hasColumn('platform_audit_logs', 'new_state')) {
                $table->json('new_state')->nullable()->after('previous_state');
            }
            if (! Schema::hasColumn('platform_audit_logs', 'reason')) {
                $table->text('reason')->nullable()->after('new_state');
            }
            if (! Schema::hasColumn('platform_audit_logs', 'result')) {
                $table->string('result', 30)->default('success')->after('reason');
            }
            if (! Schema::hasColumn('platform_audit_logs', 'correlation_id')) {
                $table->string('correlation_id', 64)->nullable()->after('result');
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_admin_sessions');
        Schema::dropIfExists('platform_admin_invitations');
        Schema::dropIfExists('platform_roles');
    }
};
