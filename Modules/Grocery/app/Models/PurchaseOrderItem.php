<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseOrderItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_order_items';

    protected $fillable = [
        'business_id',
        'purchase_order_id',
        'variant_id',
        'variant_unit_id',
        'unit_id',
        'ordered_quantity',
        'base_quantity',
        'accepted_base_quantity',
        'rejected_base_quantity',
        'cancelled_base_quantity',
        'invoiced_base_quantity',
        'estimated_unit_price',
        'estimated_line_total',
    ];

    protected function casts(): array
    {
        return [
            'ordered_quantity' => 'string',
            'base_quantity' => 'string',
            'accepted_base_quantity' => 'string',
            'rejected_base_quantity' => 'string',
            'cancelled_base_quantity' => 'string',
            'invoiced_base_quantity' => 'string',
            'estimated_unit_price' => 'string',
            'estimated_line_total' => 'string',
        ];
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class, 'purchase_order_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
