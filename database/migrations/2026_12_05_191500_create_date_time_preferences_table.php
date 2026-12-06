<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('date_time_preferences', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('display_mode', 20)->default('date_time');
            $table->string('date_format', 40)->default('DD-MMM-YYYY');
            $table->string('time_format', 30)->default('12h');
            $table->string('separator', 20)->default('space');
            $table->string('language', 20)->default('app');
            $table->string('numerals', 20)->default('en');
            $table->boolean('enforce_business_default')->default(false);
            $table->boolean('use_business_default')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('date_time_preferences');
    }
};
