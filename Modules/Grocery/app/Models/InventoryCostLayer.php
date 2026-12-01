<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class InventoryCostLayer extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_inventory_cost_layers';

    protected $fillable = [
        'business_id',
        'variant_id',
        'warehouse_id',
        'stock_movement_id',
        'batch_id',
        'source_type',
        'source_id',
        'original_quantity',
        'remaining_quantity',
        'unit_cost',
        'original_value',
        'remaining_value',
        'is_cost_known',
        'acquired_at',
    ];

    protected function casts(): array
    {
        return [
            'original_quantity' => 'string',
            'remaining_quantity' => 'string',
            'unit_cost' => 'string',
            'original_value' => 'string',
            'remaining_value' => 'string',
            'is_cost_known' => 'boolean',
            'acquired_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }
}
