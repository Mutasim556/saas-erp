<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalePaymentTender extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_payment_tenders';

    protected $fillable = [
        'business_id',
        'sale_payment_id',
        'tender_key',
        'payment_method_id',
        'financial_account_id',
        'method_type_snapshot',
        'method_name_snapshot',
        'account_name_snapshot',
        'tendered_amount',
        'cash_change_amount',
        'net_retained_amount',
        'external_reference',
        'confirmation_status',
        'confirmation_source',
        'confirmed_by',
        'confirmed_at',
        'financial_account_transaction_id',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'tendered_amount' => 'string',
            'cash_change_amount' => 'string',
            'net_retained_amount' => 'string',
            'confirmed_at' => 'datetime',
            'sort_order' => 'integer',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(SalePayment::class, 'sale_payment_id');
    }

    public function paymentMethod(): BelongsTo
    {
        return $this->belongsTo(PaymentMethod::class, 'payment_method_id');
    }

    public function financialAccount(): BelongsTo
    {
        return $this->belongsTo(FinancialAccount::class, 'financial_account_id');
    }

    public function financialTransaction(): BelongsTo
    {
        return $this->belongsTo(FinancialAccountTransaction::class, 'financial_account_transaction_id');
    }

    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by');
    }
}
