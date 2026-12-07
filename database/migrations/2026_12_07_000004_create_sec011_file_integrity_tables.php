<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('security_fim_settings')) {
            Schema::create('security_fim_settings', function (Blueprint $table) {
                $table->id();
                $table->string('operating_mode', 30)->default('development');
                $table->unsignedInteger('critical_scan_interval_minutes')->default(15);
                $table->unsignedInteger('standard_scan_interval_minutes')->default(60);
                $table->boolean('auto_baseline_accept')->default(false);
                $table->json('exclusions_json')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_fim_baselines')) {
            Schema::create('security_fim_baselines', function (Blueprint $table) {
                $table->id();
                $table->string('version_ref', 40)->unique();
                $table->string('environment', 30)->default('local');
                $table->unsignedInteger('file_count')->default(0);
                $table->string('manifest_path', 255);
                $table->string('manifest_hash', 64);
                $table->boolean('is_active')->default(true);
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamp('published_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_fim_scans')) {
            Schema::create('security_fim_scans', function (Blueprint $table) {
                $table->id();
                $table->string('scan_ref', 40)->unique();
                $table->string('scan_type', 30)->default('quick');
                $table->string('status', 30)->default('completed');
                $table->unsignedInteger('files_scanned')->default(0);
                $table->unsignedInteger('verified_count')->default(0);
                $table->unsignedInteger('modified_count')->default(0);
                $table->unsignedInteger('added_count')->default(0);
                $table->unsignedInteger('deleted_count')->default(0);
                $table->unsignedInteger('duration_ms')->default(0);
                $table->unsignedBigInteger('triggered_by')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('security_fim_findings')) {
            Schema::create('security_fim_findings', function (Blueprint $table) {
                $table->id();
                $table->string('finding_ref', 40)->unique();
                $table->string('relative_path', 255)->index();
                $table->string('file_category', 40)->default('config');
                $table->string('change_type', 40)->default('modified');
                $table->string('severity', 20)->default('high');
                $table->string('expected_hash', 64)->nullable();
                $table->string('observed_hash', 64)->nullable();
                $table->unsignedBigInteger('expected_size')->nullable();
                $table->unsignedBigInteger('observed_size')->nullable();
                $table->unsignedInteger('detection_count')->default(1);
                $table->string('status', 30)->default('pending_review')->index();
                $table->string('baseline_version', 40)->nullable();
                $table->timestamp('first_detected_at')->nullable();
                $table->timestamp('last_detected_at')->nullable();
                $table->unsignedBigInteger('reviewed_by')->nullable();
                $table->string('review_reason', 255)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('security_fim_findings');
        Schema::dropIfExists('security_fim_scans');
        Schema::dropIfExists('security_fim_baselines');
        Schema::dropIfExists('security_fim_settings');
    }
};
