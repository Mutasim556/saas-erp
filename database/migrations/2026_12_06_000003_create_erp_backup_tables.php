<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('erp_backups', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('public_ref', 40)->unique();
            $table->string('name', 120);
            $table->string('scope', 30)->default('business_data');
            $table->string('storage_disk', 40)->default('local_private');
            $table->string('file_path', 255)->nullable();
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->string('checksum_sha256', 64)->nullable();
            $table->string('status', 20)->default('completed');
            $table->string('verification_status', 30)->default('not_verified');
            $table->json('manifest_json')->nullable();
            $table->timestamp('retention_until')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('erp_backup_schedules', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->string('name', 120);
            $table->string('scope', 30)->default('business_data');
            $table->string('frequency', 20)->default('daily');
            $table->string('execution_time', 10)->default('02:00');
            $table->string('timezone', 60)->default('Asia/Dhaka');
            $table->unsignedInteger('retention_days')->default(30);
            $table->boolean('enabled')->default(true);
            $table->timestamp('last_run_at')->nullable();
            $table->timestamp('next_run_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('erp_backup_audits', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('backup_id')->nullable()->index();
            $table->string('event_type', 60);
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('details')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('erp_backup_audits');
        Schema::dropIfExists('erp_backup_schedules');
        Schema::dropIfExists('erp_backups');
    }
};
