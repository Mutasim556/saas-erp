<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockTransferReceiptItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_receipt_items';

    protected $fillable = [
        'business_id',
        'receipt_id',
        'custody_id',
        'variant_id',
        'batch_id',
        'saleable_quantity',
        'damaged_quantity',
        'expired_quantity',
        'quarantined_quantity',
        'missing_quantity',
        'allocated_carrying_value',
        'stock_movement_id',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'saleable_quantity' => 'string',
            'damaged_quantity' => 'string',
            'expired_quantity' => 'string',
            'quarantined_quantity' => 'string',
            'missing_quantity' => 'string',
            'allocated_carrying_value' => 'string',
        ];
    }

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(StockTransferReceipt::class, 'receipt_id');
    }

    public function custody(): BelongsTo
    {
        return $this->belongsTo(StockInTransitCustody::class, 'custody_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
