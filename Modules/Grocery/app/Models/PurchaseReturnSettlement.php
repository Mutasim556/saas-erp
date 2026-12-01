<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseReturnSettlement extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_return_settlements';

    protected $fillable = [
        'business_id',
        'purchase_return_id',
        'supplier_id',
        'settlement_type',
        'amount',
        'credit_note_number',
        'financial_account_id',
        'target_invoice_id',
        'effective_date',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'string',
            'effective_date' => 'date',
        ];
    }

    public function purchaseReturn(): BelongsTo
    {
        return $this->belongsTo(PurchaseReturn::class, 'purchase_return_id');
    }
}
