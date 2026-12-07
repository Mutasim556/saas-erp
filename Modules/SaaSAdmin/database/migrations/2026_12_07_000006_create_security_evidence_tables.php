<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_security_evidence')) {
            Schema::create('platform_security_evidence', function (Blueprint $table) {
                $table->id();
                $table->string('evidence_reference', 40)->unique();
                $table->foreignId('incident_id')->constrained('platform_security_incidents')->cascadeOnDelete();
                $table->string('incident_reference', 40)->index();
                $table->unsignedInteger('version_number')->default(1);
                $table->string('status', 30)->default('pending')->index();
                $table->json('formats');
                $table->string('json_path', 255)->nullable();
                $table->string('png_path', 255)->nullable();
                $table->string('pdf_path', 255)->nullable();
                $table->string('json_sha256', 64)->nullable();
                $table->string('png_sha256', 64)->nullable();
                $table->string('pdf_sha256', 64)->nullable();
                $table->unsignedBigInteger('total_size_bytes')->default(0);
                $table->string('viewport', 20)->default('1366x768');
                $table->json('snapshot');
                $table->text('error_message')->nullable();
                $table->timestamp('generated_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_security_evidence');
    }
};
