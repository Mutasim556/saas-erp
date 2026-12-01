<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerCreditPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_credit_policies';

    protected $fillable = [
        'business_id',
        'customer_id',
        'authorization_status',
        'credit_limit',
        'credit_period_days',
        'warning_threshold_percent',
        'overdue_policy',
        'grace_period_days',
        'effective_date',
        'expiry_date',
        'suspension_reason',
        'suspended_at',
        'suspended_by',
        'review_date',
        'approved_by',
        'approved_at',
        'version',
        'reason',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'credit_limit' => 'string',
            'credit_period_days' => 'integer',
            'warning_threshold_percent' => 'integer',
            'grace_period_days' => 'integer',
            'effective_date' => 'date:Y-m-d',
            'expiry_date' => 'date:Y-m-d',
            'suspended_at' => 'datetime',
            'review_date' => 'date:Y-m-d',
            'approved_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function suspender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'suspended_by');
    }
}
