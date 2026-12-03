<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;

class CashbookTransaction extends Model
{
    protected $table = 'grocery_cashbook_transactions';

    protected $fillable = [
        'business_id',
        'shop_id',
        'financial_account_id',
        'transaction_ref',
        'transaction_type',
        'classification',
        'direction',
        'amount',
        'fee_amount',
        'balance_before',
        'balance_after',
        'counterparty_name',
        'external_ref',
        'transfer_group_ref',
        'status',
        'notes',
        'transaction_date',
        'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'fee_amount' => 'decimal:2',
        'balance_before' => 'decimal:2',
        'balance_after' => 'decimal:2',
        'transaction_date' => 'date',
    ];
}
