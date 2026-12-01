<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class ExpirySetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_expiry_settings';

    protected $fillable = [
        'business_id',
        'category_id',
        'variant_id',
        'early_warning_days',
        'near_expiry_days',
        'critical_days',
        'block_expiry_day_sales',
        'min_remaining_shelf_life_days',
        'default_allocation_strategy',
        'notifications_enabled',
        'daily_check_time',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'early_warning_days' => 'integer',
            'near_expiry_days' => 'integer',
            'critical_days' => 'integer',
            'block_expiry_day_sales' => 'boolean',
            'min_remaining_shelf_life_days' => 'integer',
            'notifications_enabled' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
