<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class BarcodePrinterProfile extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_barcode_printer_profiles';

    protected $fillable = [
        'business_id',
        'name',
        'manufacturer_model',
        'printer_type',
        'width_mm',
        'height_mm',
        'dpi',
        'orientation',
        'is_default',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'width_mm' => 'decimal:2',
        'height_mm' => 'decimal:2',
        'is_default' => 'boolean',
        'is_active' => 'boolean',
    ];
}
