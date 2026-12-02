<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceLine extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_lines';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'draft_line_id',
        'product_id',
        'variant_id',
        'variant_unit_id',
        'product_name_snapshot',
        'product_name_bn_snapshot',
        'variant_name_snapshot',
        'sku_snapshot',
        'barcode',
        'unit_name_snapshot',
        'base_unit_name_snapshot',
        'quantity',
        'conversion_numerator',
        'conversion_denominator',
        'base_quantity',
        'unit_price',
        'original_unit_price',
        'is_price_overridden',
        'override_reason',
        'pricing_tier',
        'price_source',
        'pricing_policy_id',
        'gross_line_amount',
        'line_discount_type',
        'line_discount_input',
        'line_discount_amount',
        'allocated_invoice_discount',
        'net_before_invoice_discount',
        'final_line_amount',
        'line_discount_reason',
        'discount_approval_id',
        'tax_profile_id',
        'tax_rate_version_id',
        'tax_classification',
        'tax_inclusion_mode',
        'tax_rate',
        'taxable_base',
        'included_tax_amount',
        'additional_tax_amount',
        'net_sales_amount',
        'final_payable_amount',
        'allocated_cost_total',
        'gross_profit',
        'tax_snapshot_json',
        'notes',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'base_quantity' => 'string',
            'unit_price' => 'string',
            'original_unit_price' => 'string',
            'is_price_overridden' => 'boolean',
            'gross_line_amount' => 'string',
            'line_discount_input' => 'string',
            'line_discount_amount' => 'string',
            'allocated_invoice_discount' => 'string',
            'net_before_invoice_discount' => 'string',
            'final_line_amount' => 'string',
            'tax_rate' => 'string',
            'taxable_base' => 'string',
            'included_tax_amount' => 'string',
            'additional_tax_amount' => 'string',
            'net_sales_amount' => 'string',
            'final_payable_amount' => 'string',
            'allocated_cost_total' => 'string',
            'gross_profit' => 'string',
            'tax_snapshot_json' => 'array',
            'sort_order' => 'integer',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function stockAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceStockAllocation::class, 'sale_invoice_line_id')->orderBy('id');
    }

    public function batchAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceBatchAllocation::class, 'sale_invoice_line_id')->orderBy('id');
    }

    public function costAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceCostAllocation::class, 'sale_invoice_line_id')->orderBy('id');
    }
}
