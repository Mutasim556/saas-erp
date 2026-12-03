<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WasteReportLine extends Model
{
    protected $table = 'grocery_waste_report_lines';

    protected $fillable = [
        'waste_report_id',
        'business_id',
        'product_id',
        'variant_id',
        'batch_id',
        'waste_reason_id',
        'quantity',
        'recovered_quantity',
        'disposed_quantity',
        'unit_cost',
        'line_loss_value',
        'line_status',
        'notes',
    ];

    protected $casts = [
        'quantity' => 'decimal:6',
        'recovered_quantity' => 'decimal:6',
        'disposed_quantity' => 'decimal:6',
        'unit_cost' => 'decimal:4',
        'line_loss_value' => 'decimal:4',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(WasteReport::class, 'waste_report_id');
    }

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

    public function reason(): BelongsTo
    {
        return $this->belongsTo(WasteReason::class, 'waste_reason_id');
    }
}
