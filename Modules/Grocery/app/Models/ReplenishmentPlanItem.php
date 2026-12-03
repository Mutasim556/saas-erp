<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Models\Warehouse;

class ReplenishmentPlanItem extends Model
{
    protected $table = 'grocery_replenishment_plan_items';

    protected $fillable = [
        'plan_id',
        'business_id',
        'product_id',
        'variant_id',
        'source_warehouse_id',
        'transfer_qty',
        'supplier_id',
        'purchase_qty',
        'estimated_unit_cost',
        'estimated_line_cost',
        'override_reason',
    ];

    protected $casts = [
        'transfer_qty' => 'decimal:6',
        'purchase_qty' => 'decimal:6',
        'estimated_unit_cost' => 'decimal:2',
        'estimated_line_cost' => 'decimal:2',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function sourceWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'source_warehouse_id');
    }
}
