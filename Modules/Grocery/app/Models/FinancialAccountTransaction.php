<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class FinancialAccountTransaction extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_financial_account_transactions';

    protected $fillable = [
        'business_id',
        'financial_account_id',
        'transaction_type',
        'signed_amount',
        'balance_after',
        'source_type',
        'source_id',
        'effective_date',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'signed_amount' => 'string',
            'balance_after' => 'string',
            'effective_date' => 'date',
        ];
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(FinancialAccount::class, 'financial_account_id');
    }
}
