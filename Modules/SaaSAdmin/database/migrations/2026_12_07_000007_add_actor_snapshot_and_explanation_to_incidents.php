<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_security_incidents', function (Blueprint $table) {
            if (! Schema::hasColumn('platform_security_incidents', 'actor_type')) {
                $table->string('actor_type', 40)->default('unauthenticated')->after('detection_source');
            }
            if (! Schema::hasColumn('platform_security_incidents', 'actor_id')) {
                $table->unsignedBigInteger('actor_id')->nullable()->after('actor_type');
            }
            if (! Schema::hasColumn('platform_security_incidents', 'actor_snapshot')) {
                $table->json('actor_snapshot')->nullable()->after('actor_id');
            }
            if (! Schema::hasColumn('platform_security_incidents', 'explanation')) {
                $table->json('explanation')->nullable()->after('actor_snapshot');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_security_incidents', function (Blueprint $table) {
            $table->dropColumn(['actor_type', 'actor_id', 'actor_snapshot', 'explanation']);
        });
    }
};
