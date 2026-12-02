<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesDiscountPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_discount_policies';

    protected $fillable = [
        'business_id',
        'shop_id',
        'name',
        'enable_product_discount',
        'enable_invoice_discount',
        'max_cashier_product_pct',
        'max_cashier_product_fixed',
        'max_cashier_invoice_pct',
        'max_cashier_invoice_fixed',
        'max_combined_pct',
        'allow_100_percent_free_item',
        'min_invoice_amount_for_discount',
        'require_reason',
        'minimum_price_enforcement',
        'retail_discount_allowed',
        'wholesale_discount_allowed',
        'product_presets',
        'invoice_presets',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'enable_product_discount' => 'boolean',
            'enable_invoice_discount' => 'boolean',
            'max_cashier_product_pct' => 'string',
            'max_cashier_product_fixed' => 'string',
            'max_cashier_invoice_pct' => 'string',
            'max_cashier_invoice_fixed' => 'string',
            'max_combined_pct' => 'string',
            'allow_100_percent_free_item' => 'boolean',
            'min_invoice_amount_for_discount' => 'string',
            'require_reason' => 'boolean',
            'retail_discount_allowed' => 'boolean',
            'wholesale_discount_allowed' => 'boolean',
            'product_presets' => 'array',
            'invoice_presets' => 'array',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', 'active');
    }
}
