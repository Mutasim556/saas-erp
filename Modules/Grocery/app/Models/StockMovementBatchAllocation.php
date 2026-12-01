<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockMovementBatchAllocation extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_stock_movement_batch_allocations';

    protected $fillable = [
        'business_id',
        'stock_movement_id',
        'batch_id',
        'base_quantity',
        'base_unit_id',
        'source_receipt_reference',
        'original_allocation_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'base_quantity' => 'string',
            'created_at' => 'datetime',
        ];
    }

    public function stockMovement(): BelongsTo
    {
        return $this->belongsTo(StockMovement::class, 'stock_movement_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }
}
