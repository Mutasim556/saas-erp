<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('topbar_theme', 30)->default('midnight')->after('appearance_mode');
            $table->string('topbar_style', 20)->default('gradient')->after('topbar_theme');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['topbar_theme', 'topbar_style']);
        });
    }
};
