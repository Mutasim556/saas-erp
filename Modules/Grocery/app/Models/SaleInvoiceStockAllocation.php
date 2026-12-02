<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class SaleInvoiceStockAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_stock_allocations';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'sale_invoice_line_id',
        'stock_movement_id',
        'warehouse_id',
        'variant_id',
        'unit_id',
        'base_unit_id',
        'sales_quantity',
        'base_quantity',
        'before_balance',
        'after_balance',
        'idempotency_key',
        'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'sales_quantity' => 'string',
            'base_quantity' => 'string',
            'before_balance' => 'string',
            'after_balance' => 'string',
            'posted_at' => 'datetime',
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

    public function stockMovement(): BelongsTo
    {
        return $this->belongsTo(StockMovement::class, 'stock_movement_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
