<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseExpenseAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_expense_allocations';

    protected $fillable = [
        'business_id',
        'purchase_invoice_expense_id',
        'purchase_invoice_item_id',
        'allocation_method',
        'allocation_basis_quantity',
        'allocation_basis_unit',
        'allocation_weight',
        'allocated_amount',
        'rounding_residual',
        'calculation_version',
    ];

    protected function casts(): array
    {
        return [
            'allocation_basis_quantity' => 'string',
            'allocation_weight' => 'string',
            'allocated_amount' => 'string',
            'rounding_residual' => 'string',
            'calculation_version' => 'integer',
        ];
    }

    public function expense(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoiceExpense::class, 'purchase_invoice_expense_id');
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoiceItem::class, 'purchase_invoice_item_id');
    }
}
