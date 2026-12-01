<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grocery_products', function (Blueprint $table) {
            $table->string('product_structure', 20)->default('simple')->after('product_type');
            $table->index(['business_id', 'product_structure'], 'gp_business_structure_idx');
        });

        Schema::create('grocery_product_attributes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('name_bn', 120)->nullable();
            $table->string('code', 40);
            $table->string('slug', 140);
            $table->integer('sort_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'gpa_business_code_unique');
            $table->unique(['business_id', 'slug'], 'gpa_business_slug_unique');
            $table->index(['business_id', 'status'], 'gpa_business_status_idx');
        });

        Schema::create('grocery_product_attribute_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('attribute_id')->constrained('grocery_product_attributes')->cascadeOnDelete();
            $table->string('value', 120);
            $table->string('value_bn', 120)->nullable();
            $table->string('normalized_value', 120);
            $table->integer('sort_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['attribute_id', 'normalized_value'], 'gpav_attr_norm_unique');
            $table->index(['business_id', 'attribute_id'], 'gpav_business_attr_idx');
        });

        Schema::create('grocery_product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('grocery_products')->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 180);
            $table->string('name_bn', 180)->nullable();
            $table->string('combination_key', 255)->default('default');
            $table->boolean('is_default')->default(false);
            $table->foreignId('base_unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('net_content_quantity', 18, 6)->nullable();
            $table->foreignId('net_content_unit_id')->nullable()->constrained('grocery_units')->nullOnDelete();
            $table->string('image')->nullable();
            $table->boolean('track_batches')->default(false);
            $table->boolean('track_expiry')->default(false);
            $table->integer('sort_order')->default(0);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['business_id', 'code'], 'gpv_business_code_unique');
            $table->unique(['product_id', 'combination_key'], 'gpv_product_combo_unique');
            $table->index(['business_id', 'status'], 'gpv_business_status_idx');
        });

        Schema::create('grocery_product_variant_attribute_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses', 'id', 'gpvav_business_fk')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants', 'id', 'gpvav_variant_fk')->cascadeOnDelete();
            $table->foreignId('attribute_id')->constrained('grocery_product_attributes', 'id', 'gpvav_attr_fk')->cascadeOnDelete();
            $table->foreignId('attribute_value_id')->constrained('grocery_product_attribute_values', 'id', 'gpvav_attr_val_fk')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['variant_id', 'attribute_id'], 'gpvav_variant_attr_unique');
        });

        Schema::create('grocery_variant_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('grocery_product_variants')->cascadeOnDelete();
            $table->foreignId('unit_id')->constrained('grocery_units')->restrictOnDelete();
            $table->decimal('numerator', 24, 8);
            $table->decimal('denominator', 24, 8)->default(1);
            $table->boolean('is_purchase_unit')->default(false);
            $table->boolean('is_sales_unit')->default(false);
            $table->boolean('is_default_purchase_unit')->default(false);
            $table->boolean('is_default_sales_unit')->default(false);
            $table->string('status', 20)->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['variant_id', 'unit_id'], 'gvu_variant_unit_unique');
            $table->index(['business_id', 'variant_id'], 'gvu_business_variant_idx');
        });

        // Safe idempotent backfill for existing G017 products
        $products = DB::table('grocery_products')->get();
        foreach ($products as $product) {
            $existingVariant = DB::table('grocery_product_variants')
                ->where('product_id', $product->id)
                ->where('is_default', true)
                ->first();

            if (! $existingVariant) {
                $variantId = DB::table('grocery_product_variants')->insertGetId([
                    'business_id' => $product->business_id,
                    'product_id' => $product->id,
                    'code' => $product->code.'-V1',
                    'name' => $product->name,
                    'name_bn' => $product->name_bn,
                    'combination_key' => 'default',
                    'is_default' => true,
                    'base_unit_id' => $product->base_unit_id,
                    'net_content_quantity' => $product->net_content_quantity,
                    'net_content_unit_id' => $product->net_content_unit_id,
                    'image' => $product->image,
                    'track_batches' => $product->track_batches,
                    'track_expiry' => $product->track_expiry,
                    'sort_order' => 0,
                    'status' => $product->status,
                    'created_by' => $product->created_by,
                    'updated_by' => $product->updated_by,
                    'created_at' => $product->created_at ?? now(),
                    'updated_at' => $product->updated_at ?? now(),
                ]);

                $productUnits = DB::table('grocery_product_units')
                    ->where('product_id', $product->id)
                    ->get();

                foreach ($productUnits as $pu) {
                    DB::table('grocery_variant_units')->insertOrIgnore([
                        'business_id' => $pu->business_id,
                        'variant_id' => $variantId,
                        'unit_id' => $pu->unit_id,
                        'numerator' => $pu->numerator,
                        'denominator' => $pu->denominator,
                        'is_purchase_unit' => $pu->is_purchase_unit,
                        'is_sales_unit' => $pu->is_sales_unit,
                        'is_default_purchase_unit' => $pu->is_default_purchase_unit,
                        'is_default_sales_unit' => $pu->is_default_sales_unit,
                        'status' => $pu->status,
                        'created_by' => $pu->created_by,
                        'updated_by' => $pu->updated_by,
                        'created_at' => $pu->created_at ?? now(),
                        'updated_at' => $pu->updated_at ?? now(),
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('grocery_variant_units');
        Schema::dropIfExists('grocery_product_variant_attribute_values');
        Schema::dropIfExists('grocery_product_variants');
        Schema::dropIfExists('grocery_product_attribute_values');
        Schema::dropIfExists('grocery_product_attributes');

        Schema::table('grocery_products', function (Blueprint $table) {
            $table->dropIndex('gp_business_structure_idx');
            $table->dropColumn('product_structure');
        });
    }
};
