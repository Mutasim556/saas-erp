<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;

class VariantUnit extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_variant_units';

    protected $fillable = [
        'business_id',
        'variant_id',
        'unit_id',
        'numerator',
        'denominator',
        'is_purchase_unit',
        'is_sales_unit',
        'is_default_purchase_unit',
        'is_default_sales_unit',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'numerator' => 'string',
            'denominator' => 'string',
            'is_purchase_unit' => 'boolean',
            'is_sales_unit' => 'boolean',
            'is_default_purchase_unit' => 'boolean',
            'is_default_sales_unit' => 'boolean',
            'status' => CategoryStatus::class,
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }
}
