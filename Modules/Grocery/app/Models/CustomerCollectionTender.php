<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerCollectionTender extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_collection_tenders';

    protected $fillable = [
        'business_id',
        'collection_id',
        'payment_method_id',
        'financial_account_id',
        'amount',
        'reference',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'string',
        ];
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
