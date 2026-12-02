<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesDiscountReason extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_discount_reasons';

    protected $fillable = [
        'business_id',
        'code',
        'label',
        'label_bn',
        'requires_note',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'requires_note' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }
}
