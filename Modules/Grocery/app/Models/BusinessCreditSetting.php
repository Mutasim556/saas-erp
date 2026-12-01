<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class BusinessCreditSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_business_credit_settings';

    protected $fillable = [
        'business_id',
        'default_credit_limit',
        'default_credit_period_days',
        'default_warning_threshold_percent',
        'default_overdue_policy',
        'default_grace_period_days',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'default_credit_limit' => 'string',
            'default_credit_period_days' => 'integer',
            'default_warning_threshold_percent' => 'integer',
            'default_grace_period_days' => 'integer',
        ];
    }
}
