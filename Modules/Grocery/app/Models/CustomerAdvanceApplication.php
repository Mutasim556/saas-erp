<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerAdvanceApplication extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_advance_applications';

    protected $fillable = [
        'business_id',
        'customer_id',
        'customer_advance_credit_id',
        'sale_invoice_id',
        'obligation_id',
        'application_target',
        'applied_amount',
        'source_reference_snapshot',
        'target_reference_snapshot',
        'applied_at',
        'actor_id',
    ];

    protected function casts(): array
    {
        return [
            'applied_amount' => 'string',
            'applied_at' => 'datetime',
        ];
    }

    public function advanceCredit(): BelongsTo
    {
        return $this->belongsTo(CustomerAdvanceCredit::class, 'customer_advance_credit_id');
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function obligation(): BelongsTo
    {
        return $this->belongsTo(CustomerReceivableObligation::class, 'obligation_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
