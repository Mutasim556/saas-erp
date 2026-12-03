<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class BarcodeLabelTemplate extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_barcode_label_templates';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'template_type',
        'width_mm',
        'height_mm',
        'barcode_format',
        'language',
        'elements_json',
        'is_system',
        'is_active',
        'is_default',
        'version',
        'created_by',
    ];

    protected $casts = [
        'width_mm' => 'decimal:2',
        'height_mm' => 'decimal:2',
        'elements_json' => 'array',
        'is_system' => 'boolean',
        'is_active' => 'boolean',
        'is_default' => 'boolean',
    ];
}
