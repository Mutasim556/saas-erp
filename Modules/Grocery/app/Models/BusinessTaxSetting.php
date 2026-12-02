<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class BusinessTaxSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_business_tax_settings';

    protected $fillable = [
        'business_id',
        'shop_id',
        'is_vat_registered',
        'bin_number',
        'legal_business_name',
        'default_inclusion_mode',
        'default_tax_profile_id',
        'rounding_mode',
        'display_tax_breakdown',
        'require_tax_configured_for_sale',
        'effective_from',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_vat_registered' => 'boolean',
            'display_tax_breakdown' => 'boolean',
            'require_tax_configured_for_sale' => 'boolean',
            'effective_from' => 'datetime',
        ];
    }

    public function defaultTaxProfile(): BelongsTo
    {
        return $this->belongsTo(TaxProfile::class, 'default_tax_profile_id');
    }
}
