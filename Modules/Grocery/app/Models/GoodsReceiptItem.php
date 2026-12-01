<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class GoodsReceiptItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_goods_receipt_items';

    protected $fillable = [
        'business_id',
        'goods_receipt_id',
        'purchase_order_item_id',
        'variant_id',
        'unit_id',
        'delivered_quantity',
        'accepted_quantity',
        'rejected_quantity',
        'pending_inspection_quantity',
        'rejection_reason',
        'accepted_base_quantity',
        'unit_cost',
    ];

    protected function casts(): array
    {
        return [
            'delivered_quantity' => 'string',
            'accepted_quantity' => 'string',
            'rejected_quantity' => 'string',
            'pending_inspection_quantity' => 'string',
            'accepted_base_quantity' => 'string',
            'unit_cost' => 'string',
        ];
    }

    public function goodsReceipt(): BelongsTo
    {
        return $this->belongsTo(GoodsReceipt::class, 'goods_receipt_id');
    }

    public function purchaseOrderItem(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrderItem::class, 'purchase_order_item_id');
    }
}
