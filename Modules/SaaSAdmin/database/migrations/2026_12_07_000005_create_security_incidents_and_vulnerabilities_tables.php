<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_security_incidents')) {
            Schema::create('platform_security_incidents', function (Blueprint $table) {
                $table->id();
                $table->string('incident_reference', 40)->unique();
                $table->string('grouping_key', 64)->index();
                $table->string('category', 50)->index();
                $table->string('subtype', 60)->nullable();
                $table->string('severity', 20)->default('medium')->index();
                $table->string('detection_source', 60)->default('laravel_middleware');
                $table->string('trusted_ip', 45)->index();
                $table->string('address_type', 30);
                $table->string('country_code', 8)->nullable()->index();
                $table->string('target_path', 255);
                $table->string('http_method', 10)->default('GET');
                $table->unsignedSmallInteger('http_status')->default(403);
                $table->string('policy_code', 60)->nullable();
                $table->string('outcome', 20)->default('denied')->index();
                $table->unsignedBigInteger('attempt_count')->default(1);
                $table->timestamp('first_observed_at')->nullable();
                $table->timestamp('last_observed_at')->nullable()->index();
                $table->string('investigation_status', 30)->default('open')->index();
                $table->boolean('investigation_hold')->default(false);
                $table->unsignedInteger('retention_days')->default(90);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_vulnerability_findings')) {
            Schema::create('platform_vulnerability_findings', function (Blueprint $table) {
                $table->id();
                $table->string('finding_reference', 40)->unique();
                $table->string('component', 120);
                $table->string('advisory_id', 80)->nullable();
                $table->string('installed_version', 40)->nullable();
                $table->string('severity', 20)->default('medium');
                $table->string('detection_source', 60)->default('dependency_audit');
                $table->text('recommended_remediation')->nullable();
                $table->string('status', 30)->default('open');
                $table->timestamp('first_detected_at')->nullable();
                $table->timestamp('last_verified_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_vulnerability_findings');
        Schema::dropIfExists('platform_security_incidents');
    }
};
