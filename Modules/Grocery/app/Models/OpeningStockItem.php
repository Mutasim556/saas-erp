<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class OpeningStockItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_opening_stock_items';

    protected $fillable = [
        'business_id',
        'opening_stock_id',
        'variant_id',
        'variant_unit_id',
        'quantity',
        'conversion_numerator',
        'conversion_denominator',
        'base_unit_id',
        'base_quantity',
        'opening_unit_cost',
        'opening_base_unit_cost',
        'opening_total_cost',
        'stock_movement_id',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'base_quantity' => 'string',
            'opening_unit_cost' => 'string',
            'opening_base_unit_cost' => 'string',
            'opening_total_cost' => 'string',
        ];
    }

    public function openingStock(): BelongsTo
    {
        return $this->belongsTo(OpeningStock::class, 'opening_stock_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function variantUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'variant_unit_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }

    public function stockMovement(): BelongsTo
    {
        return $this->belongsTo(StockMovement::class, 'stock_movement_id');
    }
}
