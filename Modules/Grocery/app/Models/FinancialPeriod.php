<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FinancialPeriod extends Model
{
    protected $table = 'grocery_financial_periods';

    protected $fillable = [
        'business_id',
        'shop_id',
        'period_ref',
        'name',
        'financial_year',
        'period_type',
        'start_date',
        'end_date',
        'status',
        'closing_version',
        'net_sales_revenue',
        'net_cogs',
        'gross_profit',
        'operating_expenses',
        'net_profit',
        'reopen_reason',
        'approved_by',
        'approved_at',
        'closed_by',
        'closed_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'approved_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function snapshots(): HasMany
    {
        return $this->hasMany(FinancialPeriodSnapshot::class, 'financial_period_id');
    }
}
