<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_customer_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcg_business_fk')->cascadeOnDelete();
            $table->string('group_code', 50);
            $table->string('name', 150);
            $table->string('name_bn', 150)->nullable();
            $table->string('slug', 160);
            $table->string('description', 500)->nullable();
            $table->string('icon', 50)->default('users');
            $table->string('color', 30)->default('emerald');
            $table->string('pricing_preference', 20)->default('inherit');
            $table->string('credit_preference', 20)->default('none');
            $table->boolean('is_default')->default(false);
            $table->unsignedInteger('display_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->constrained('users', 'id', 'gcg_created_by_fk')->restrictOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gcg_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'group_code'], 'gcg_business_code_unique');
            $table->unique(['business_id', 'slug'], 'gcg_business_slug_unique');
            $table->index(['business_id', 'status'], 'gcg_business_status_idx');
        });

        Schema::table('grocery_customers', function (Blueprint $table) {
            $table->foreignId('customer_group_id')
                ->nullable()
                ->after('customer_type')
                ->constrained('grocery_customer_groups', 'id', 'gcus_group_fk')
                ->nullOnDelete();
        });

        Schema::create('grocery_customer_group_membership_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcgmh_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gcgmh_customer_fk')->cascadeOnDelete();
            $table->foreignId('from_group_id')->nullable()->constrained('grocery_customer_groups', 'id', 'gcgmh_from_group_fk')->nullOnDelete();
            $table->foreignId('to_group_id')->nullable()->constrained('grocery_customer_groups', 'id', 'gcgmh_to_group_fk')->nullOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users', 'id', 'gcgmh_actor_fk')->nullOnDelete();
            $table->string('reason', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'customer_id'], 'gcgmh_business_customer_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customer_group_membership_history');

        Schema::table('grocery_customers', function (Blueprint $table) {
            $table->dropForeign('gcus_group_fk');
            $table->dropColumn('customer_group_id');
        });

        Schema::dropIfExists('grocery_customer_groups');
    }
};
