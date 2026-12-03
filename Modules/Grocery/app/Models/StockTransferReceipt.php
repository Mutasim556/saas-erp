<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class StockTransferReceipt extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_receipts';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'dispatch_id',
        'receipt_number',
        'destination_warehouse_id',
        'status',
        'idempotency_key',
        'received_at',
        'received_by',
        'notes',
        'total_saleable_quantity',
        'total_restricted_quantity',
        'total_missing_quantity',
        'total_allocated_cost',
    ];

    protected function casts(): array
    {
        return [
            'received_at' => 'datetime',
            'total_saleable_quantity' => 'string',
            'total_restricted_quantity' => 'string',
            'total_missing_quantity' => 'string',
            'total_allocated_cost' => 'string',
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

    public function destinationWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'destination_warehouse_id');
    }

    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(StockTransferReceiptItem::class, 'receipt_id');
    }
}
