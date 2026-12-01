<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class InventoryValuationMovement extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_inventory_valuation_movements';

    protected $fillable = [
        'business_id',
        'variant_id',
        'warehouse_id',
        'stock_movement_id',
        'costing_method',
        'direction',
        'quantity',
        'unit_cost',
        'value_change',
        'is_cost_known',
        'idempotency_key',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'unit_cost' => 'string',
            'value_change' => 'string',
            'is_cost_known' => 'boolean',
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

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
