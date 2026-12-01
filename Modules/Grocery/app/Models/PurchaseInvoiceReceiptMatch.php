<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseInvoiceReceiptMatch extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_invoice_receipt_matches';

    protected $fillable = [
        'business_id',
        'purchase_invoice_id',
        'goods_receipt_id',
        'purchase_order_id',
        'matched_quantity',
        'price_variance_amount',
        'has_discrepancy',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'matched_quantity' => 'string',
            'price_variance_amount' => 'string',
            'has_discrepancy' => 'boolean',
        ];
    }
}
