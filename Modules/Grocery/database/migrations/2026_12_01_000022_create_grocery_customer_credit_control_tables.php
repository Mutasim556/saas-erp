<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_business_credit_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gbcs_business_fk')->cascadeOnDelete();
            $table->decimal('default_credit_limit', 18, 6)->nullable();
            $table->unsignedInteger('default_credit_period_days')->default(15);
            $table->unsignedInteger('default_warning_threshold_percent')->default(80);
            $table->string('default_overdue_policy', 30)->default('block'); // block, block_after_grace, warn_only
            $table->unsignedInteger('default_grace_period_days')->default(0);
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'gbcs_updated_by_fk')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id'], 'gbcs_business_unique');
        });

        Schema::create('grocery_customer_group_credit_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gcgcp_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_group_id')->constrained('grocery_customer_groups', 'id', 'gcgcp_group_fk')->cascadeOnDelete();
            $table->decimal('credit_limit', 18, 6)->nullable();
            $table->unsignedInteger('credit_period_days')->default(15);
            $table->unsignedInteger('warning_threshold_percent')->default(80);
            $table->string('overdue_policy', 30)->default('block');
            $table->unsignedInteger('grace_period_days')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gcgcp_approved_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'customer_group_id'], 'gcgcp_business_group_unique');
        });

        Schema::create('grocery_customer_credit_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gccp_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('grocery_customers', 'id', 'gccp_customer_fk')->cascadeOnDelete();
            $table->string('authorization_status', 30)->default('not_requested'); // not_requested, requested, pending_approval, approved, rejected, suspended, revoked
            $table->decimal('credit_limit', 18, 6)->nullable();
            $table->unsignedInteger('credit_period_days')->nullable();
            $table->unsignedInteger('warning_threshold_percent')->nullable();
            $table->string('overdue_policy', 30)->nullable();
            $table->unsignedInteger('grace_period_days')->nullable();
            $table->date('effective_date')->nullable();
            $table->date('expiry_date')->nullable();
            $table->string('suspension_reason', 500)->nullable();
            $table->timestamp('suspended_at')->nullable();
            $table->foreignId('suspended_by')->nullable()->constrained('users', 'id', 'gccp_suspended_by_fk')->nullOnDelete();
            $table->date('review_date')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users', 'id', 'gccp_approved_by_fk')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->string('reason', 500)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['business_id', 'customer_id'], 'gccp_business_cust_unique');
            $table->index(['business_id', 'authorization_status'], 'gccp_business_auth_idx');
        });

        Schema::create('grocery_customer_credit_policy_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gccph_business_fk')->cascadeOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('grocery_customers', 'id', 'gccph_customer_fk')->cascadeOnDelete();
            $table->string('action', 60);
            $table->json('previous_values')->nullable();
            $table->json('new_values')->nullable();
            $table->string('reason', 500)->nullable();
            $table->foreignId('actor_id')->constrained('users', 'id', 'gccph_actor_fk')->restrictOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'customer_id'], 'gccph_business_cust_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_customer_credit_policy_history');
        Schema::dropIfExists('grocery_customer_credit_policies');
        Schema::dropIfExists('grocery_customer_group_credit_policies');
        Schema::dropIfExists('grocery_business_credit_settings');
    }
};
