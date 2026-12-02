<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesDiscountRule extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_discount_rules';

    protected $fillable = [
        'business_id',
        'scope_type',
        'scope_id',
        'is_excluded_from_product_discount',
        'is_excluded_from_invoice_discount',
        'max_discount_pct',
        'max_discount_fixed',
        'retail_allowed',
        'wholesale_allowed',
        'effective_from',
        'effective_until',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'is_excluded_from_product_discount' => 'boolean',
            'is_excluded_from_invoice_discount' => 'boolean',
            'max_discount_pct' => 'string',
            'max_discount_fixed' => 'string',
            'retail_allowed' => 'boolean',
            'wholesale_allowed' => 'boolean',
            'effective_from' => 'datetime',
            'effective_until' => 'datetime',
        ];
    }
}
