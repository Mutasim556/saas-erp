<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class TaxProfile extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_tax_profiles';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'classification',
        'component_name',
        'calculation_method',
        'price_inclusion_mode',
        'jurisdiction',
        'official_reference',
        'requires_compliance_review',
        'description',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'requires_compliance_review' => 'boolean',
        ];
    }

    public function rateVersions(): HasMany
    {
        return $this->hasMany(TaxRateVersion::class, 'tax_profile_id')->orderByDesc('effective_from')->orderByDesc('id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', 'active');
    }
}
