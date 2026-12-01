<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class GoodsReceipt extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_goods_receipts';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'purchase_order_id',
        'receiving_warehouse_id',
        'receipt_number',
        'receipt_date',
        'delivery_challan_number',
        'status',
        'idempotency_key',
        'posted_by',
        'posted_at',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'receipt_date' => 'date',
            'posted_at' => 'datetime',
        ];
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class, 'purchase_order_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(GoodsReceiptItem::class, 'goods_receipt_id');
    }
}
