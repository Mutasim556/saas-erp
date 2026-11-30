<?php

namespace Modules\Grocery\Models;

use Modules\Business\Concerns\BelongsToBusiness;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Grocery\Enums\CategoryStatus;

class UnitConversion extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_unit_conversions';

    protected $fillable = [
        'business_id',
        'from_unit_id',
        'to_unit_id',
        'numerator',
        'denominator',
        'conversion_type',
        'is_system_defined',
        'description',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'numerator' => 'string',
            'denominator' => 'string',
            'is_system_defined' => 'boolean',
            'status' => CategoryStatus::class,
        ];
    }

    public function fromUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'from_unit_id');
    }

    public function toUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'to_unit_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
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
