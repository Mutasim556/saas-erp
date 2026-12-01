<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseReturnItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_return_items';

    protected $fillable = [
        'business_id',
        'purchase_return_id',
        'purchase_invoice_item_id',
        'variant_id',
        'unit_id',
        'quantity',
        'base_quantity',
        'unit_credit_rate',
        'expected_credit_amount',
        'carrying_value_removed',
        'promised_replacement_qty',
        'received_replacement_qty',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'string',
            'base_quantity' => 'string',
            'unit_credit_rate' => 'string',
            'expected_credit_amount' => 'string',
            'carrying_value_removed' => 'string',
            'promised_replacement_qty' => 'string',
            'received_replacement_qty' => 'string',
        ];
    }

    public function purchaseReturn(): BelongsTo
    {
        return $this->belongsTo(PurchaseReturn::class, 'purchase_return_id');
    }

    public function purchaseInvoiceItem(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoiceItem::class, 'purchase_invoice_item_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
