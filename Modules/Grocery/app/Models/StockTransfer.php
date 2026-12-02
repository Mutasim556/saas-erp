<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class StockTransfer extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfers';

    protected $fillable = [
        'business_id',
        'transfer_number',
        'source_shop_id',
        'source_warehouse_id',
        'destination_shop_id',
        'destination_warehouse_id',
        'requested_date',
        'expected_dispatch_date',
        'expected_arrival_date',
        'transfer_reason',
        'notes',
        'approval_status',
        'document_status',
        'physical_status',
        'reconciliation_status',
        'version',
        'estimated_total_cost',
        'requested_by',
        'approved_by',
        'approved_at',
        'rejected_by',
        'rejected_at',
        'rejection_reason',
        'cancelled_by',
        'cancelled_at',
        'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'requested_date' => 'date:Y-m-d',
            'expected_dispatch_date' => 'date:Y-m-d',
            'expected_arrival_date' => 'date:Y-m-d',
            'estimated_total_cost' => 'string',
            'version' => 'integer',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function sourceShop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'source_shop_id');
    }

    public function sourceWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'source_warehouse_id');
    }

    public function destinationShop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'destination_shop_id');
    }

    public function destinationWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'destination_warehouse_id');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(StockTransferItem::class, 'stock_transfer_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(StockTransferAuditLog::class, 'stock_transfer_id');
    }

    public function dispatches(): HasMany
    {
        return $this->hasMany(StockTransferDispatch::class, 'stock_transfer_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(StockTransferReceipt::class, 'stock_transfer_id');
    }

    public function discrepancies(): HasMany
    {
        return $this->hasMany(StockTransferDiscrepancy::class, 'stock_transfer_id');
    }
}
