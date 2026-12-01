<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CostingMethod;

class InventoryCostingSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_inventory_costing_settings';

    protected $fillable = [
        'business_id',
        'costing_method',
        'valuation_pool',
        'missing_cost_policy',
        'effective_date',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'costing_method' => CostingMethod::class,
            'effective_date' => 'date',
        ];
    }
}
