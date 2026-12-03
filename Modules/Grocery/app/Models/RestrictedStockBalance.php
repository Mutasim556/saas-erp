<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class RestrictedStockBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_transfer_restricted_stock_balances';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'variant_id',
        'batch_id',
        'condition_type',
        'quantity',
        'carrying_value',
        'source_reference',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'carrying_value' => 'string',
        ];
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
