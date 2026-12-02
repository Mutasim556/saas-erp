<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PosDraftItem extends Model
{
    protected $table = 'grocery_pos_draft_items';

    protected $fillable = [
        'pos_draft_id',
        'draft_line_id',
        'product_id',
        'variant_id',
        'variant_unit_id',
        'barcode',
        'quantity',
        'numerator',
        'denominator',
        'base_quantity',
        'unit_price',
        'original_unit_price',
        'is_price_overridden',
        'override_reason',
        'override_by',
        'override_at',
        'minimum_quantity_applied',
        'minimum_selling_price',
        'line_discount_type',
        'line_discount_input',
        'line_discount_amount',
        'line_discount_reason_id',
        'line_discount_reason',
        'line_discount_note',
        'net_before_invoice_discount',
        'allocated_invoice_discount',
        'final_line_amount',
        'discount_excluded',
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
        'tax_status',
        'tax_snapshot_json',
        'price_source',
        'pricing_tier',
        'pricing_policy_id',
        'price_resolved_at',
        'notes',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'numerator' => 'string',
            'denominator' => 'string',
            'base_quantity' => 'string',
            'unit_price' => 'string',
            'original_unit_price' => 'string',
            'is_price_overridden' => 'boolean',
            'override_at' => 'datetime',
            'minimum_quantity_applied' => 'string',
            'minimum_selling_price' => 'string',
            'line_discount_input' => 'string',
            'line_discount_amount' => 'string',
            'net_before_invoice_discount' => 'string',
            'allocated_invoice_discount' => 'string',
            'final_line_amount' => 'string',
            'discount_excluded' => 'boolean',
            'tax_rate' => 'string',
            'taxable_base' => 'string',
            'included_tax_amount' => 'string',
            'additional_tax_amount' => 'string',
            'net_sales_amount' => 'string',
            'final_payable_amount' => 'string',
            'tax_snapshot_json' => 'array',
            'price_resolved_at' => 'datetime',
            'sort_order' => 'integer',
        ];
    }

    public function draft(): BelongsTo
    {
        return $this->belongsTo(PosDraft::class, 'pos_draft_id');
    }
}
