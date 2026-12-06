<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;

class FinancialPeriodSnapshot extends Model
{
    protected $table = 'grocery_financial_period_snapshots';

    protected $fillable = [
        'business_id',
        'financial_period_id',
        'version',
        'snapshot_json',
        'closed_by',
        'closed_at',
    ];

    protected function casts(): array
    {
        return [
            'snapshot_json' => 'array',
            'closed_at' => 'datetime',
        ];
    }
}
