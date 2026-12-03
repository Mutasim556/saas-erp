<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;

class ReorderSetting extends Model
{
    protected $table = 'grocery_reorder_settings';

    protected $fillable = [
        'business_id',
        'default_strategy',
        'default_lookback_days',
        'default_lead_time_days',
        'transfer_before_purchase',
        'require_approval',
    ];

    protected $casts = [
        'transfer_before_purchase' => 'boolean',
        'require_approval' => 'boolean',
    ];
}
