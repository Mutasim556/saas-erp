<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class CustomerCollection extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_collections';

    protected $fillable = [
        'business_id',
        'customer_id',
        'shop_id',
        'sale_payment_id',
        'linked_sale_invoice_id',
        'reference_number',
        'collection_type',
        'collection_date',
        'total_tender_amount',
        'applied_advance_amount',
        'allocated_due_amount',
        'excess_to_advance_amount',
        'previous_gross_receivables',
        'remaining_gross_receivables',
        'previous_available_advances',
        'remaining_available_advances',
        'status',
        'idempotency_key',
        'version',
        'notes',
        'created_by',
        'posted_by',
        'posted_at',
        'reversed_by',
        'reversed_at',
        'reversal_reason',
    ];

    protected function casts(): array
    {
        return [
            'collection_date' => 'date:Y-m-d',
            'total_tender_amount' => 'string',
            'applied_advance_amount' => 'string',
            'allocated_due_amount' => 'string',
            'excess_to_advance_amount' => 'string',
            'previous_gross_receivables' => 'string',
            'remaining_gross_receivables' => 'string',
            'previous_available_advances' => 'string',
            'remaining_available_advances' => 'string',
            'posted_at' => 'datetime',
            'reversed_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function tenders(): HasMany
    {
        return $this->hasMany(CustomerCollectionTender::class, 'collection_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(CustomerCollectionAllocation::class, 'collection_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }
}
