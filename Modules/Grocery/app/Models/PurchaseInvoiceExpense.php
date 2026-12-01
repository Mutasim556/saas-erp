<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseInvoiceExpense extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_invoice_expenses';

    protected $fillable = [
        'business_id',
        'purchase_invoice_id',
        'expense_category_id',
        'description',
        'amount',
        'currency',
        'billing_source_type',
        'beneficiary_reference',
        'external_document_reference',
        'expense_date',
        'cost_treatment',
        'allocation_method',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'string',
            'expense_date' => 'date',
        ];
    }

    public function purchaseInvoice(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoice::class, 'purchase_invoice_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(PurchaseExpenseCategory::class, 'expense_category_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(PurchaseExpenseAllocation::class, 'purchase_invoice_expense_id');
    }
}
