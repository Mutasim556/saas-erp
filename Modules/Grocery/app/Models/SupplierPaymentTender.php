<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierPaymentTender extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_payment_tenders';

    protected $fillable = [
        'business_id',
        'supplier_payment_id',
        'payment_method_id',
        'financial_account_id',
        'amount',
        'external_reference',
        'clearance_status',
        'effective_date',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'string',
            'effective_date' => 'date',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(SupplierPayment::class, 'supplier_payment_id');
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
