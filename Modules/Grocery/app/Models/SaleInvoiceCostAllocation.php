<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceCostAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_cost_allocations';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'sale_invoice_line_id',
        'warehouse_id',
        'variant_id',
        'inventory_valuation_movement_id',
        'inventory_cost_layer_id',
        'valuation_method',
        'base_quantity',
        'unit_cost',
        'allocated_cost',
        'allocated_cost_exact',
        'rounding_residual',
        'net_sales_excluding_tax',
        'gross_profit',
        'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'base_quantity' => 'string',
            'unit_cost' => 'string',
            'allocated_cost' => 'string',
            'allocated_cost_exact' => 'string',
            'rounding_residual' => 'string',
            'net_sales_excluding_tax' => 'string',
            'gross_profit' => 'string',
            'posted_at' => 'datetime',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function saleInvoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function line(): BelongsTo
    {
        return $this->belongsTo(SaleInvoiceLine::class, 'sale_invoice_line_id');
    }

    public function valuationMovement(): BelongsTo
    {
        return $this->belongsTo(InventoryValuationMovement::class, 'inventory_valuation_movement_id');
    }

    public function costLayer(): BelongsTo
    {
        return $this->belongsTo(InventoryCostLayer::class, 'inventory_cost_layer_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(\Modules\Business\Models\Warehouse::class, 'warehouse_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
