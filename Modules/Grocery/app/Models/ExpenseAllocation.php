<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class ExpenseAllocation extends Model
{
    protected $table = 'grocery_expense_allocations';

    protected $fillable = [
        'expense_id',
        'business_id',
        'shop_id',
        'warehouse_id',
        'allocation_type',
        'percentage',
        'amount',
    ];

    protected $casts = [
        'percentage' => 'decimal:4',
        'amount' => 'decimal:2',
    ];

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }
}
