<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class RepackingTemplate extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_repacking_templates';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'source_product_id',
        'source_variant_id',
        'finished_product_id',
        'finished_variant_id',
        'package_size',
        'expected_output_qty',
        'normal_waste_pct',
        'requires_quality_check',
        'is_active',
        'version',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'package_size' => 'decimal:6',
        'expected_output_qty' => 'decimal:6',
        'normal_waste_pct' => 'decimal:4',
        'requires_quality_check' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function sourceProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'source_product_id');
    }

    public function finishedProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'finished_product_id');
    }
}
