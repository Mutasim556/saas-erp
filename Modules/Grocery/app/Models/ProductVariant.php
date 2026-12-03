<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;

class ProductVariant extends Model
{
    use BelongsToBusiness;
    use SoftDeletes;

    protected $table = 'grocery_product_variants';

    protected $fillable = [
        'business_id',
        'product_id',
        'code',
        'sku',
        'sku_assigned_at',
        'sku_assigned_by',
        'name',
        'name_bn',
        'combination_key',
        'is_default',
        'base_unit_id',
        'net_content_quantity',
        'net_content_unit_id',
        'image',
        'track_batches',
        'track_expiry',
        'sort_order',
        'status',
        'tax_profile_id',
        'tax_inclusion_override',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'sku_assigned_at' => 'datetime',
            'net_content_quantity' => 'string',
            'track_batches' => 'boolean',
            'track_expiry' => 'boolean',
            'sort_order' => 'integer',
            'status' => CategoryStatus::class,
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }

    public function batches(): HasMany
    {
        return $this->hasMany(Batch::class, 'variant_id');
    }

    public function netContentUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'net_content_unit_id');
    }

    public function attributeValues(): BelongsToMany
    {
        return $this->belongsToMany(
            ProductAttributeValue::class,
            'grocery_product_variant_attribute_values',
            'variant_id',
            'attribute_value_id'
        )->withPivot(['business_id', 'attribute_id'])->withTimestamps();
    }

    public function variantUnits(): HasMany
    {
        return $this->hasMany(VariantUnit::class, 'variant_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
