<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepackingSourceLine extends Model
{
    protected $table = 'grocery_repacking_source_lines';

    protected $fillable = [
        'repacking_order_id',
        'business_id',
        'product_id',
        'variant_id',
        'batch_id',
        'quantity',
        'reusable_remainder',
        'normal_waste',
        'abnormal_waste',
        'unit_cost',
        'carrying_value',
        'notes',
    ];

    protected $casts = [
        'quantity' => 'decimal:6',
        'reusable_remainder' => 'decimal:6',
        'normal_waste' => 'decimal:6',
        'abnormal_waste' => 'decimal:6',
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

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }
}
