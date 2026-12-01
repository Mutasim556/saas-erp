<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;

class PricingPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_pricing_policies';

    protected $fillable = [
        'business_id',
        'name',
        'description',
        'pricing_method',
        'cost_basis',
        'markup_percentage',
        'margin_percentage',
        'fixed_profit_amount',
        'rounding_method',
        'update_mode',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'markup_percentage' => 'string',
            'margin_percentage' => 'string',
            'fixed_profit_amount' => 'string',
            'status' => CategoryStatus::class,
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
