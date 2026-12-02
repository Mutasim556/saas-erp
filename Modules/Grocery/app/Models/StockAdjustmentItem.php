<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockAdjustmentItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_adjustment_items';

    protected $fillable = [
        'business_id',
        'stock_adjustment_id',
        'product_id',
        'variant_id',
        'unit_id',
        'conversion_factor',
        'system_quantity_snapshot',
        'snapshot_taken_at',
        'entered_physical_quantity',
        'adjustment_quantity',
        'base_quantity',
        'batch_id',
        'condition_type',
        'target_condition_type',
        'unit_cost',
        'total_cost',
        'valuation_method',
        'stock_movement_id',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'conversion_factor' => 'string',
            'system_quantity_snapshot' => 'string',
            'snapshot_taken_at' => 'datetime',
            'entered_physical_quantity' => 'string',
            'adjustment_quantity' => 'string',
            'base_quantity' => 'string',
            'unit_cost' => 'string',
            'total_cost' => 'string',
        ];
    }

    public function adjustment(): BelongsTo
    {
        return $this->belongsTo(StockAdjustment::class, 'stock_adjustment_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }
}
