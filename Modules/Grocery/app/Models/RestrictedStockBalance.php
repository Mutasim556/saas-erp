<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class RestrictedStockBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_restricted_stock_balances';

    protected $fillable = [
        'business_id',
        'variant_id',
        'warehouse_id',
        'batch_id',
        'condition_type',
        'quantity',
        'impaired_cost_total',
        'last_sales_return_id',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'impaired_cost_total' => 'string',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }
}
