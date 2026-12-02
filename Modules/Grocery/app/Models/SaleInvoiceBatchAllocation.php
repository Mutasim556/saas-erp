<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceBatchAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_batch_allocations';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'sale_invoice_line_id',
        'batch_id',
        'stock_movement_batch_allocation_id',
        'allocated_base_quantity',
        'remaining_batch_quantity_after',
        'expiry_date_snapshot',
        'batch_code_snapshot',
        'manufacturer_lot_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'allocated_base_quantity' => 'string',
            'remaining_batch_quantity_after' => 'string',
            'expiry_date_snapshot' => 'date:Y-m-d',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function line(): BelongsTo
    {
        return $this->belongsTo(SaleInvoiceLine::class, 'sale_invoice_line_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }
}
