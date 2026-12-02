<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesReturnLine extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_return_lines';

    protected $fillable = [
        'business_id',
        'sales_return_id',
        'sale_invoice_line_id',
        'product_id',
        'variant_id',
        'variant_unit_id',
        'return_quantity',
        'conversion_numerator',
        'conversion_denominator',
        'base_quantity',
        'original_unit_price',
        'gross_return_amount',
        'product_discount_reversed',
        'invoice_discount_reversed',
        'net_before_tax_reversed',
        'included_tax_reversed',
        'additional_tax_reversed',
        'total_tax_reversed',
        'net_return_entitlement',
        'restored_cost_total',
        'impaired_cost_total',
        'reason_code',
        'notes',
        'line_snapshot_json',
    ];

    protected function casts(): array
    {
        return [
            'return_quantity' => 'string',
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'base_quantity' => 'string',
            'original_unit_price' => 'string',
            'gross_return_amount' => 'string',
            'product_discount_reversed' => 'string',
            'invoice_discount_reversed' => 'string',
            'net_before_tax_reversed' => 'string',
            'included_tax_reversed' => 'string',
            'additional_tax_reversed' => 'string',
            'total_tax_reversed' => 'string',
            'net_return_entitlement' => 'string',
            'restored_cost_total' => 'string',
            'impaired_cost_total' => 'string',
            'line_snapshot_json' => 'array',
        ];
    }

    public function salesReturn(): BelongsTo
    {
        return $this->belongsTo(SalesReturn::class, 'sales_return_id');
    }

    public function saleInvoiceLine(): BelongsTo
    {
        return $this->belongsTo(SaleInvoiceLine::class, 'sale_invoice_line_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function conditions(): HasMany
    {
        return $this->hasMany(SalesReturnLineCondition::class, 'sales_return_line_id');
    }

    public function costAllocations(): HasMany
    {
        return $this->hasMany(SalesReturnCostAllocation::class, 'sales_return_line_id');
    }
}
