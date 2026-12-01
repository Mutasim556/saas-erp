<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PriceHistory extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_price_histories';

    protected $fillable = [
        'business_id',
        'variant_id',
        'variant_unit_id',
        'pricing_channel',
        'previous_price',
        'new_price',
        'cost_basis_snapshot',
        'pricing_method',
        'effective_date',
        'reason',
        'changed_by',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'previous_price' => 'string',
            'new_price' => 'string',
            'cost_basis_snapshot' => 'string',
            'effective_date' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
