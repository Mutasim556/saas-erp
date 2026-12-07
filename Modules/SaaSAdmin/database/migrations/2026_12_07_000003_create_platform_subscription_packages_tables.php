<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('platform_packages')) {
            Schema::create('platform_packages', function (Blueprint $table) {
                $table->id();
                $table->string('code', 60)->unique();
                $table->string('name', 120);
                $table->string('name_bn', 120)->nullable();
                $table->string('short_description', 255)->nullable();
                $table->text('description')->nullable();
                $table->string('icon', 40)->default('Package');
                $table->string('accent_color', 20)->default('#6366F1');
                $table->string('badge_text', 40)->nullable();
                $table->integer('display_order')->default(0);
                $table->string('visibility', 20)->default('public'); // public, internal
                $table->string('status', 20)->default('draft'); // draft, published, archived
                $table->boolean('is_featured')->default(false);
                $table->unsignedBigInteger('current_version_id')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('platform_package_versions')) {
            Schema::create('platform_package_versions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('platform_package_id')->constrained('platform_packages')->cascadeOnDelete();
                $table->unsignedInteger('version_number')->default(1);
                $table->string('status', 20)->default('draft'); // draft, published, superseded
                $table->string('currency', 10)->default('BDT');
                $table->boolean('is_free')->default(false);
                $table->json('prices');
                $table->json('modules');
                $table->json('features');
                $table->json('resource_limits');
                $table->boolean('trial_enabled')->default(false);
                $table->unsignedInteger('trial_days')->default(14);
                $table->timestamp('published_at')->nullable();
                $table->foreignId('published_by')->nullable()->constrained('platform_admins')->nullOnDelete();
                $table->timestamps();

                $table->unique(['platform_package_id', 'version_number'], 'pkg_version_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_package_versions');
        Schema::dropIfExists('platform_packages');
    }
};
