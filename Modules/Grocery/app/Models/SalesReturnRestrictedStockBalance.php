<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesReturnRestrictedStockBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_restricted_stock_balances';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'variant_id',
        'batch_id',
        'condition_type',
        'quantity',
        'impaired_cost_total',
        'last_sales_return_id',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:6',
            'impaired_cost_total' => 'decimal:6',
        ];
    }
}
