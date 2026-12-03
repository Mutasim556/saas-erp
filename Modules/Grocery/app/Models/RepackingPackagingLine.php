<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepackingPackagingLine extends Model
{
    protected $table = 'grocery_repacking_packaging_lines';

    protected $fillable = [
        'repacking_order_id',
        'business_id',
        'product_id',
        'variant_id',
        'required_quantity',
        'consumed_quantity',
        'wasted_quantity',
        'unit_cost',
        'carrying_value',
        'notes',
    ];

    protected $casts = [
        'required_quantity' => 'decimal:6',
        'consumed_quantity' => 'decimal:6',
        'wasted_quantity' => 'decimal:6',
        'unit_cost' => 'decimal:4',
        'carrying_value' => 'decimal:4',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
