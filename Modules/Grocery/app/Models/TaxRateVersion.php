<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class TaxRateVersion extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_tax_rate_versions';

    protected $fillable = [
        'business_id',
        'tax_profile_id',
        'rate',
        'fixed_amount',
        'effective_from',
        'effective_until',
        'status',
        'reason',
        'approved_by',
        'approved_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'rate' => 'string',
            'fixed_amount' => 'string',
            'effective_from' => 'datetime',
            'effective_until' => 'datetime',
            'approved_at' => 'datetime',
        ];
    }

    public function taxProfile(): BelongsTo
    {
        return $this->belongsTo(TaxProfile::class, 'tax_profile_id');
    }
}
