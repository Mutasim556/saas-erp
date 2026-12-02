<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockTransferDispatchItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_dispatch_items';

    protected $fillable = [
        'business_id',
        'dispatch_id',
        'stock_transfer_item_id',
        'variant_id',
        'batch_id',
        'dispatched_quantity',
        'base_quantity',
        'allocated_unit_cost',
        'allocated_total_cost',
        'valuation_method',
        'stock_movement_id',
    ];

    protected function casts(): array
    {
        return [
            'dispatched_quantity' => 'string',
            'base_quantity' => 'string',
            'allocated_unit_cost' => 'string',
            'allocated_total_cost' => 'string',
        ];
    }

    public function dispatch(): BelongsTo
    {
        return $this->belongsTo(StockTransferDispatch::class, 'dispatch_id');
    }

    public function transferItem(): BelongsTo
    {
        return $this->belongsTo(StockTransferItem::class, 'stock_transfer_item_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
