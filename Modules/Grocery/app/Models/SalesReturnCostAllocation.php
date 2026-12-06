<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesReturnCostAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_return_cost_allocations';

    protected $fillable = [
        'business_id',
        'sales_return_id',
        'sales_return_line_id',
        'sale_invoice_cost_allocation_id',
        'inventory_cost_layer_id',
        'warehouse_id',
        'variant_id',
        'condition_type',
        'valuation_method',
        'base_quantity',
        'unit_cost',
        'restored_cost_amount',
        'impaired_cost_amount',
    ];

    protected function casts(): array
    {
        return [
            'base_quantity' => 'string',
            'unit_cost' => 'string',
            'restored_cost_amount' => 'string',
            'impaired_cost_amount' => 'string',
        ];
    }

    public function salesReturn(): BelongsTo
    {
        return $this->belongsTo(SalesReturn::class, 'sales_return_id');
    }

    public function line(): BelongsTo
    {
        return $this->belongsTo(SalesReturnLine::class, 'sales_return_line_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(\Modules\Business\Models\Warehouse::class, 'warehouse_id');
    }
}
