<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class StockCountItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_count_items';

    protected $fillable = [
        'business_id',
        'stock_count_id',
        'product_id',
        'variant_id',
        'batch_id',
        'condition_type',
        'expected_quantity_snapshot',
        'snapshot_taken_at',
        'counted_quantity',
        'accepted_quantity',
        'discrepancy_quantity',
        'recount_required',
        'counted_by',
        'counted_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'expected_quantity_snapshot' => 'string',
            'snapshot_taken_at' => 'datetime',
            'counted_quantity' => 'string',
            'accepted_quantity' => 'string',
            'discrepancy_quantity' => 'string',
            'recount_required' => 'boolean',
            'counted_at' => 'datetime',
        ];
    }

    public function stockCount(): BelongsTo
    {
        return $this->belongsTo(StockCount::class, 'stock_count_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(StockCountAttempt::class, 'stock_count_item_id');
    }
}
