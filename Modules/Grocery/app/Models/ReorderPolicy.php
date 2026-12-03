<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Models\Warehouse;

class ReorderPolicy extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_reorder_policies';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'product_id',
        'variant_id',
        'strategy',
        'min_stock',
        'max_stock',
        'reorder_point',
        'target_stock',
        'safety_stock',
        'lead_time_days',
        'lookback_days',
        'preferred_supplier_id',
        'min_order_qty',
        'order_multiple',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'min_stock' => 'decimal:6',
        'max_stock' => 'decimal:6',
        'reorder_point' => 'decimal:6',
        'target_stock' => 'decimal:6',
        'safety_stock' => 'decimal:6',
        'min_order_qty' => 'decimal:6',
        'order_multiple' => 'decimal:6',
        'is_active' => 'boolean',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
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
