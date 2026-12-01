<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class PurchaseOrder extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_orders';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'purchasing_shop_id',
        'receiving_warehouse_id',
        'order_number',
        'order_date',
        'expected_delivery_date',
        'document_status',
        'receiving_status',
        'invoice_matching_status',
        'estimated_merchandise_total',
        'approved_by',
        'approved_at',
        'issued_at',
        'supplier_confirmed_at',
        'supplier_confirmation_ref',
        'closed_by',
        'closed_at',
        'closure_reason',
        'version',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'order_date' => 'date',
            'expected_delivery_date' => 'date',
            'estimated_merchandise_total' => 'string',
            'approved_at' => 'datetime',
            'issued_at' => 'datetime',
            'supplier_confirmed_at' => 'datetime',
            'closed_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function receivingWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'receiving_warehouse_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseOrderItem::class, 'purchase_order_id');
    }

    public function goodsReceipts(): HasMany
    {
        return $this->hasMany(GoodsReceipt::class, 'purchase_order_id');
    }
}
