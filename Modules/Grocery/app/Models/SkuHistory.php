<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SkuHistory extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_sku_histories';

    protected $fillable = [
        'business_id',
        'variant_id',
        'previous_sku',
        'new_sku',
        'reason',
        'changed_by',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
