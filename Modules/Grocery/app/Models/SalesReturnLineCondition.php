<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesReturnLineCondition extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_return_line_conditions';

    protected $fillable = [
        'business_id',
        'sales_return_id',
        'sales_return_line_id',
        'condition_type',
        'base_quantity',
        'batch_id',
        'stock_movement_id',
        'restricted_stock_balance_id',
        'restored_cost_amount',
        'impaired_cost_amount',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'base_quantity' => 'string',
            'restored_cost_amount' => 'string',
            'impaired_cost_amount' => 'string',
        ];
    }

    public function line(): BelongsTo
    {
        return $this->belongsTo(SalesReturnLine::class, 'sales_return_line_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function stockMovement(): BelongsTo
    {
        return $this->belongsTo(StockMovement::class, 'stock_movement_id');
    }
}
