<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseInvoiceItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_invoice_items';

    protected $fillable = [
        'business_id',
        'purchase_invoice_id',
        'line_number',
        'variant_id',
        'variant_unit_id',
        'quantity',
        'purchase_unit_id',
        'base_unit_id',
        'conversion_numerator',
        'conversion_denominator',
        'base_quantity',
        'conversion_source',
        'conversion_status',
        'unit_purchase_price',
        'gross_line_amount',
        'normalized_base_unit_cost',
        'measured_weight_gross',
        'measured_weight_tare',
        'measured_weight_net',
        'conversion_verified_at',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'line_number' => 'integer',
            'quantity' => 'string',
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'base_quantity' => 'string',
            'unit_purchase_price' => 'string',
            'gross_line_amount' => 'string',
            'normalized_base_unit_cost' => 'string',
            'measured_weight_gross' => 'string',
            'measured_weight_tare' => 'string',
            'measured_weight_net' => 'string',
            'conversion_verified_at' => 'datetime',
        ];
    }

    public function variantUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'variant_unit_id');
    }

    public function purchaseInvoice(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoice::class, 'purchase_invoice_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function purchaseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'purchase_unit_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }

    public function batchAllocations(): HasMany
    {
        return $this->hasMany(PurchaseInvoiceBatchAllocation::class, 'purchase_invoice_item_id');
    }
}
