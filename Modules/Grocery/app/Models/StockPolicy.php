<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class StockPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_policies';

    protected $fillable = [
        'business_id',
        'variant_id',
        'scope_type',
        'shop_id',
        'warehouse_id',
        'safety_stock',
        'minimum_stock',
        'reorder_point',
        'target_stock',
        'maximum_stock',
        'minimum_order_quantity',
        'order_multiple',
        'preferred_purchase_unit_id',
        'lead_time_days',
        'monitoring_enabled',
        'notification_enabled',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'safety_stock' => 'string',
            'minimum_stock' => 'string',
            'reorder_point' => 'string',
            'target_stock' => 'string',
            'maximum_stock' => 'string',
            'minimum_order_quantity' => 'string',
            'order_multiple' => 'string',
            'lead_time_days' => 'integer',
            'monitoring_enabled' => 'boolean',
            'notification_enabled' => 'boolean',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function preferredPurchaseUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'preferred_purchase_unit_id');
    }
}
