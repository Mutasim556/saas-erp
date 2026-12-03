<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepackingOutputLine extends Model
{
    protected $table = 'grocery_repacking_output_lines';

    protected $fillable = [
        'repacking_order_id',
        'business_id',
        'product_id',
        'variant_id',
        'finished_batch_id',
        'package_size',
        'expected_packets',
        'actual_packets',
        'total_content',
        'expiry_date',
        'allocated_carrying_value',
        'unit_cost',
        'notes',
    ];

    protected $casts = [
        'package_size' => 'decimal:6',
        'expected_packets' => 'decimal:6',
        'actual_packets' => 'decimal:6',
        'total_content' => 'decimal:6',
        'expiry_date' => 'date:Y-m-d',
        'allocated_carrying_value' => 'decimal:4',
        'unit_cost' => 'decimal:4',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function finishedBatch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'finished_batch_id');
    }
}
