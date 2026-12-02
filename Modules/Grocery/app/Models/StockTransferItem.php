<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockTransferItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_items';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'product_id',
        'variant_id',
        'sales_unit_id',
        'conversion_numerator',
        'conversion_denominator',
        'conversion_factor',
        'requested_quantity',
        'base_quantity',
        'batch_id',
        'provisional_unit_cost',
        'provisional_total_cost',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'conversion_factor' => 'string',
            'requested_quantity' => 'string',
            'base_quantity' => 'string',
            'provisional_unit_cost' => 'string',
            'provisional_total_cost' => 'string',
        ];
    }

    public function transfer(): BelongsTo
    {
        return $this->belongsTo(StockTransfer::class, 'stock_transfer_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
