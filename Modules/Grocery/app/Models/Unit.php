<?php

namespace Modules\Grocery\Models;

use Modules\Business\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;

class Unit extends Model
{
    use BelongsToBusiness;
    use SoftDeletes;

    protected $table = 'grocery_units';

    protected $fillable = [
        'business_id',
        'name',
        'name_bn',
        'short_name',
        'short_name_bn',
        'code',
        'unit_type',
        'allow_decimal',
        'decimal_precision',
        'is_base_unit',
        'description',
        'color',
        'status',
        'sort_order',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'unit_type' => UnitType::class,
            'status' => CategoryStatus::class,
            'allow_decimal' => 'boolean',
            'decimal_precision' => 'integer',
            'is_base_unit' => 'boolean',
            'sort_order' => 'integer',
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

    public function scopeOfType(Builder $query, UnitType|string $type): Builder
    {
        $value = $type instanceof UnitType ? $type->value : $type;

        return $query->where('unit_type', $value);
    }
}
