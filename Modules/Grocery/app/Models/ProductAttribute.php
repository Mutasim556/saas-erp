<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;

class ProductAttribute extends Model
{
    use BelongsToBusiness;
    use SoftDeletes;

    protected $table = 'grocery_product_attributes';

    protected $fillable = [
        'business_id',
        'name',
        'name_bn',
        'code',
        'slug',
        'sort_order',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'status' => CategoryStatus::class,
            'sort_order' => 'integer',
        ];
    }

    public function values(): HasMany
    {
        return $this->hasMany(ProductAttributeValue::class, 'attribute_id')->orderBy('sort_order')->orderBy('value');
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
