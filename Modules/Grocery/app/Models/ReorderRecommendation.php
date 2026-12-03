<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Models\Warehouse;

class ReorderRecommendation extends Model
{
    protected $table = 'grocery_reorder_recommendations';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'product_id',
        'variant_id',
        'policy_id',
        'available_stock',
        'incoming_stock',
        'avg_daily_demand',
        'days_of_cover',
        'suggested_transfer_qty',
        'suggested_purchase_qty',
        'estimated_cost',
        'priority',
        'status',
        'evaluated_at',
    ];

    protected $casts = [
        'available_stock' => 'decimal:6',
        'incoming_stock' => 'decimal:6',
        'avg_daily_demand' => 'decimal:6',
        'days_of_cover' => 'decimal:2',
        'suggested_transfer_qty' => 'decimal:6',
        'suggested_purchase_qty' => 'decimal:6',
        'estimated_cost' => 'decimal:2',
        'evaluated_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function policy(): BelongsTo
    {
        return $this->belongsTo(ReorderPolicy::class, 'policy_id');
    }
}
