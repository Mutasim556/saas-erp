<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class SalePayment extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_payments';

    protected $fillable = [
        'business_id',
        'shop_id',
        'sale_invoice_id',
        'customer_id',
        'operator_user_id',
        'payment_reference',
        'currency',
        'payment_date',
        'invoice_payable_amount',
        'total_cash_tendered',
        'total_electronic_entered',
        'total_electronic_confirmed',
        'total_confirmed_tendered',
        'cash_change_amount',
        'net_cash_retained',
        'net_electronic_retained',
        'net_total_retained',
        'allocated_to_invoice_amount',
        'electronic_excess_amount',
        'remaining_unpaid_amount',
        'confirmation_status',
        'posting_status',
        'idempotency_key',
        'notes',
        'posted_at',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'payment_date' => 'datetime',
            'posted_at' => 'datetime',
            'invoice_payable_amount' => 'string',
            'total_cash_tendered' => 'string',
            'total_electronic_entered' => 'string',
            'total_electronic_confirmed' => 'string',
            'total_confirmed_tendered' => 'string',
            'cash_change_amount' => 'string',
            'net_cash_retained' => 'string',
            'net_electronic_retained' => 'string',
            'net_total_retained' => 'string',
            'allocated_to_invoice_amount' => 'string',
            'electronic_excess_amount' => 'string',
            'remaining_unpaid_amount' => 'string',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function operator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'operator_user_id');
    }

    public function tenders(): HasMany
    {
        return $this->hasMany(SalePaymentTender::class, 'sale_payment_id')->orderBy('sort_order')->orderBy('id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(SalePaymentAllocation::class, 'sale_payment_id')->orderBy('id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(SalePaymentAuditLog::class, 'sale_payment_id')->latest('id');
    }
}
