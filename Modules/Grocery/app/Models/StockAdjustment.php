<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class StockAdjustment extends Model
{
    use BelongsToBusiness, SoftDeletes;

    protected $table = 'grocery_stock_adjustments';

    protected $fillable = [
        'business_id',
        'adjustment_number',
        'shop_id',
        'warehouse_id',
        'adjustment_date',
        'adjustment_mode',
        'reason_id',
        'reason_text',
        'notes',
        'document_status',
        'approval_status',
        'version',
        'idempotency_key',
        'original_adjustment_id',
        'transfer_discrepancy_id',
        'total_positive_value',
        'total_negative_value',
        'net_value_change',
        'requested_by',
        'approved_by',
        'approved_at',
        'rejected_by',
        'rejected_at',
        'rejection_reason',
        'posted_by',
        'posted_at',
        'reversed_by',
        'reversed_at',
        'cancelled_by',
        'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'adjustment_date' => 'date:Y-m-d',
            'version' => 'integer',
            'total_positive_value' => 'string',
            'total_negative_value' => 'string',
            'net_value_change' => 'string',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
            'posted_at' => 'datetime',
            'reversed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function reason(): BelongsTo
    {
        return $this->belongsTo(StockAdjustmentReason::class, 'reason_id');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function postedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(StockAdjustmentItem::class, 'stock_adjustment_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(StockAdjustmentAuditLog::class, 'stock_adjustment_id');
    }
}
