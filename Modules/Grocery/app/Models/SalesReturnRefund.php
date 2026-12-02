<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalesReturnRefund extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_return_refunds';

    protected $fillable = [
        'business_id',
        'sales_return_id',
        'settlement_type',
        'payment_method_id',
        'financial_account_id',
        'amount',
        'external_reference',
        'refund_status',
        'financial_account_transaction_id',
        'customer_advance_credit_id',
        'customer_receivable_obligation_id',
        'confirmed_by',
        'confirmed_at',
        'failure_reason',
        'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'string',
            'confirmed_at' => 'datetime',
        ];
    }

    public function salesReturn(): BelongsTo
    {
        return $this->belongsTo(SalesReturn::class, 'sales_return_id');
    }

    public function paymentMethod(): BelongsTo
    {
        return $this->belongsTo(PaymentMethod::class, 'payment_method_id');
    }

    public function financialAccount(): BelongsTo
    {
        return $this->belongsTo(FinancialAccount::class, 'financial_account_id');
    }
}
