<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class BatchStockBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_batch_stock_balances';

    protected $fillable = [
        'business_id',
        'batch_id',
        'variant_id',
        'warehouse_id',
        'base_unit_id',
        'quantity_on_hand',
        'last_movement_id',
        'last_movement_at',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'quantity_on_hand' => 'string',
            'last_movement_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }
}
