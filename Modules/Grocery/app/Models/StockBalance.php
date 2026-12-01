<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class StockBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_balances';

    protected $fillable = [
        'business_id',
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

    public function lastMovement(): BelongsTo
    {
        return $this->belongsTo(StockMovement::class, 'last_movement_id');
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }

    public function scopeForWarehouse(Builder $query, int $warehouseId): Builder
    {
        return $query->where('warehouse_id', $warehouseId);
    }
}
