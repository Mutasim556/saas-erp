<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExpensePayment extends Model
{
    protected $table = 'grocery_expense_payments';

    protected $fillable = [
        'expense_id',
        'business_id',
        'payment_ref',
        'payment_date',
        'payment_method',
        'account_id',
        'amount',
        'reference',
        'notes',
        'recorded_by',
    ];

    protected $casts = [
        'payment_date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
    ];

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
