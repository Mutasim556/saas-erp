<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class StockTransferDispatch extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_dispatches';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'dispatch_number',
        'source_warehouse_id',
        'destination_warehouse_id',
        'status',
        'idempotency_key',
        'dispatched_at',
        'expected_arrival_at',
        'dispatched_by',
        'transport_method',
        'vehicle_reference',
        'driver_name',
        'driver_contact',
        'delivery_reference',
        'notes',
        'total_dispatched_quantity',
        'total_allocated_cost',
    ];

    protected function casts(): array
    {
        return [
            'dispatched_at' => 'datetime',
            'expected_arrival_at' => 'datetime',
            'total_dispatched_quantity' => 'string',
            'total_allocated_cost' => 'string',
        ];
    }

    public function transfer(): BelongsTo
    {
        return $this->belongsTo(StockTransfer::class, 'stock_transfer_id');
    }

    public function sourceWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'source_warehouse_id');
    }

    public function destinationWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'destination_warehouse_id');
    }

    public function dispatchedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dispatched_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(StockTransferDispatchItem::class, 'dispatch_id');
    }

    public function custodies(): HasMany
    {
        return $this->hasMany(StockInTransitCustody::class, 'dispatch_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(StockTransferReceipt::class, 'dispatch_id');
    }
}
