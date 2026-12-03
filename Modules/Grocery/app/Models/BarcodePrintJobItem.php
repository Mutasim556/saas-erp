<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BarcodePrintJobItem extends Model
{
    protected $table = 'grocery_barcode_print_job_items';

    protected $fillable = [
        'print_job_id',
        'business_id',
        'product_id',
        'variant_id',
        'batch_id',
        'barcode',
        'barcode_format',
        'price_source',
        'label_price',
        'label_count',
    ];

    protected $casts = [
        'label_price' => 'decimal:2',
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
