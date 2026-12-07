<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_geo_policies')) {
            Schema::create('platform_geo_policies', function (Blueprint $table) {
                $table->id();
                $table->string('code', 60)->unique();
                $table->string('name', 120);
                $table->string('name_bn', 120)->nullable();
                $table->string('description', 500)->nullable();
                $table->string('mode', 30)->default('monitor_only'); // disabled, monitor_only, allowlist, blocklist, custom_rules
                $table->string('scope', 40)->default('entire_platform');
                $table->integer('priority')->default(100);
                $table->string('status', 20)->default('draft'); // draft, active, disabled, archived
                $table->unsignedInteger('version_number')->default(1);
                $table->json('countries')->nullable();
                $table->json('ip_rules')->nullable();
                $table->json('schedule')->nullable();
                $table->string('unknown_location_action', 30)->default('allow_record');
                $table->string('private_network_action', 30)->default('allow_record');
                $table->foreignId('created_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_geo_access_logs')) {
            Schema::create('platform_geo_access_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('policy_id')->nullable()->constrained('platform_geo_policies')->nullOnDelete();
                $table->string('policy_code', 60)->nullable();
                $table->string('trusted_ip', 45)->index();
                $table->string('address_type', 30)->index();
                $table->string('country_code', 8)->nullable()->index();
                $table->string('country_name', 100)->nullable();
                $table->string('region', 100)->nullable();
                $table->string('city', 100)->nullable();
                $table->unsignedInteger('asn')->nullable();
                $table->string('network_org', 160)->nullable();
                $table->string('route_category', 60)->default('platform');
                $table->string('decision', 20)->index(); // allow, deny, monitor
                $table->unsignedSmallInteger('http_status')->default(200);
                $table->string('reason', 255)->nullable();
                $table->string('provider', 40)->default('maxmind_geolite2');
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_geo_access_logs');
        Schema::dropIfExists('platform_geo_policies');
    }
};
