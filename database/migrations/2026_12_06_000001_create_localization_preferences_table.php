<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('localization_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('business_id')->nullable()->index();
            $table->string('locale', 10)->default('en');
            $table->string('numeral_style', 20)->default('latin');
            $table->string('number_grouping', 20)->default('south_asian');
            $table->string('currency_display', 30)->default('symbol_prefix');
            $table->string('document_language', 20)->default('inherit');
            $table->timestamps();

            $table->unique(['user_id', 'business_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('localization_preferences');
    }
};
