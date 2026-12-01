<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class InventoryValuationBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_inventory_valuation_balances';

    protected $fillable = [
        'business_id',
        'variant_id',
        'warehouse_id',
        'costing_method',
        'valued_quantity',
        'known_inventory_value',
        'unresolved_cost_quantity',
        'cost_completeness_status',
        'last_valuation_movement_id',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'valued_quantity' => 'string',
            'known_inventory_value' => 'string',
            'unresolved_cost_quantity' => 'string',
            'version' => 'integer',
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
}
