<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerGroupCreditPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_group_credit_policies';

    protected $fillable = [
        'business_id',
        'customer_group_id',
        'credit_limit',
        'credit_period_days',
        'warning_threshold_percent',
        'overdue_policy',
        'grace_period_days',
        'status',
        'approved_by',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'credit_limit' => 'string',
            'credit_period_days' => 'integer',
            'warning_threshold_percent' => 'integer',
            'grace_period_days' => 'integer',
            'approved_at' => 'datetime',
        ];
    }

    public function customerGroup(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'customer_group_id');
    }
}
