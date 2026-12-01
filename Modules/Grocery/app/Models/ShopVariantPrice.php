<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Grocery\Enums\CategoryStatus;

class ShopVariantPrice extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_shop_variant_prices';

    protected $fillable = [
        'business_id',
        'shop_id',
        'variant_id',
        'variant_unit_id',
        'pricing_channel',
        'pricing_mode',
        'pricing_policy_id',
        'manual_price',
        'adjustment_amount',
        'adjustment_percentage',
        'cost_basis_scope',
        'minimum_quantity',
        'minimum_selling_price',
        'effective_from',
        'effective_until',
        'status',
        'approved_by',
        'approved_at',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'manual_price' => 'string',
            'adjustment_amount' => 'string',
            'adjustment_percentage' => 'string',
            'minimum_quantity' => 'string',
            'minimum_selling_price' => 'string',
            'effective_from' => 'datetime',
            'effective_until' => 'datetime',
            'approved_at' => 'datetime',
            'status' => CategoryStatus::class,
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function variantUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'variant_unit_id');
    }

    public function policy(): BelongsTo
    {
        return $this->belongsTo(PricingPolicy::class, 'pricing_policy_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }

    public function scopeForShop(Builder $query, int $shopId): Builder
    {
        return $query->where('shop_id', $shopId);
    }
}
