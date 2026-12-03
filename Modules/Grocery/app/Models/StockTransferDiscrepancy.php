<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockTransferDiscrepancy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_discrepancies';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'dispatch_id',
        'receipt_id',
        'variant_id',
        'batch_id',
        'discrepancy_type',
        'quantity',
        'carrying_value',
        'investigation_status',
        'reported_by',
        'reported_at',
        'resolved_by',
        'resolved_at',
        'reason',
        'resolution_notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'carrying_value' => 'string',
            'reported_at' => 'datetime',
            'resolved_at' => 'datetime',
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

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(StockTransferReceipt::class, 'receipt_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function reportedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    public function resolvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }
}
