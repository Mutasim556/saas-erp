<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseInvoiceBatchAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_invoice_batch_allocations';

    protected $fillable = [
        'business_id',
        'purchase_invoice_item_id',
        'existing_batch_id',
        'manufacturer_batch_number',
        'manufacturing_date',
        'expiry_date',
        'allocated_base_quantity',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'manufacturing_date' => 'date',
            'expiry_date' => 'date',
            'allocated_base_quantity' => 'string',
        ];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoiceItem::class, 'purchase_invoice_item_id');
    }

    public function existingBatch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'existing_batch_id');
    }
}
