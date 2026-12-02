<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class StockInTransitCustody extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_in_transit_custodies';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'dispatch_id',
        'dispatch_item_id',
        'source_warehouse_id',
        'destination_warehouse_id',
        'variant_id',
        'batch_id',
        'expiry_date',
        'dispatched_quantity',
        'remaining_quantity',
        'allocated_carrying_value',
        'remaining_carrying_value',
        'custody_status',
    ];

    protected function casts(): array
    {
        return [
            'expiry_date' => 'date:Y-m-d',
            'dispatched_quantity' => 'string',
            'remaining_quantity' => 'string',
            'allocated_carrying_value' => 'string',
            'remaining_carrying_value' => 'string',
        ];
    }

    public function transfer(): BelongsTo
    {
        return $this->belongsTo(StockTransfer::class, 'stock_transfer_id');
    }

    public function dispatch(): BelongsTo
    {
        return $this->belongsTo(StockTransferDispatch::class, 'dispatch_id');
    }

    public function sourceWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'source_warehouse_id');
    }

    public function destinationWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'destination_warehouse_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
