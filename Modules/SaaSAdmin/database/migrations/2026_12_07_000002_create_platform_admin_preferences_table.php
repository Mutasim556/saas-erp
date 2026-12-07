<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_admin_preferences')) {
            Schema::create('platform_admin_preferences', function (Blueprint $table) {
                $table->id();
                $table->foreignId('platform_admin_id')->unique()->constrained('platform_admins')->cascadeOnDelete();
                $table->json('appearance')->nullable();
                $table->json('localization')->nullable();
                $table->json('date_time')->nullable();
                $table->json('notifications')->nullable();
                $table->json('dashboard')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_admin_preferences');
    }
};
