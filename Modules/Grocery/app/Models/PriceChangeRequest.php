<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PriceChangeRequest extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_price_change_requests';

    protected $fillable = [
        'business_id',
        'variant_id',
        'variant_unit_id',
        'pricing_channel',
        'current_selling_price',
        'proposed_selling_price',
        'pricing_policy_id',
        'cost_basis_snapshot',
        'trigger_source',
        'status',
        'requested_by',
        'reviewed_by',
        'decision_reason',
    ];

    protected function casts(): array
    {
        return [
            'current_selling_price' => 'string',
            'proposed_selling_price' => 'string',
            'cost_basis_snapshot' => 'string',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function variantUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'variant_unit_id');
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
