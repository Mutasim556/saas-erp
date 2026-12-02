<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductStructure;
use Modules\Grocery\Enums\ProductType;

class Product extends Model
{
    use BelongsToBusiness;
    use SoftDeletes;

    protected $table = 'grocery_products';

    protected $fillable = [
        'business_id',
        'category_id',
        'subcategory_id',
        'brand_id',
        'name',
        'name_bn',
        'code',
        'slug',
        'product_type',
        'product_structure',
        'base_unit_id',
        'net_content_quantity',
        'net_content_unit_id',
        'track_batches',
        'track_expiry',
        'image',
        'description',
        'status',
        'tax_profile_id',
        'tax_inclusion_override',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'product_type' => ProductType::class,
            'product_structure' => ProductStructure::class,
            'status' => CategoryStatus::class,
            'net_content_quantity' => 'string',
            'track_batches' => 'boolean',
            'track_expiry' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function subcategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'subcategory_id');
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class, 'brand_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }

    public function netContentUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'net_content_unit_id');
    }

    public function taxProfile(): BelongsTo
    {
        return $this->belongsTo(TaxProfile::class, 'tax_profile_id');
    }

    public function productUnits(): HasMany
    {
        return $this->hasMany(ProductUnit::class, 'product_id');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'product_id')->orderBy('sort_order')->orderBy('id');
    }

    public function defaultVariant(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(ProductVariant::class, 'product_id')->where('is_default', true);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function scopeInactive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Inactive->value);
    }

    public function scopeArchived(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Archived->value);
    }

    public function scopeLoose(Builder $query): Builder
    {
        return $query->where('product_type', ProductType::Loose->value);
    }

    public function scopePackaged(Builder $query): Builder
    {
        return $query->where('product_type', ProductType::Packaged->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
