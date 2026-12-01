<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grocery_product_import_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpib_business_fk')->cascadeOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users', 'id', 'gpib_user_fk')->nullOnDelete();
            $table->string('original_filename', 255);
            $table->string('storage_path', 500);
            $table->string('checksum', 64);
            $table->string('import_mode', 30)->default('create_only');
            $table->string('status', 30)->default('uploaded');
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('processed_rows')->default(0);
            $table->unsignedInteger('created_rows')->default(0);
            $table->unsignedInteger('updated_rows')->default(0);
            $table->unsignedInteger('skipped_rows')->default(0);
            $table->unsignedInteger('failed_rows')->default(0);
            $table->json('error_summary')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['business_id', 'status'], 'gpib_business_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_product_import_batches');
    }
};
