<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class WasteReason extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_waste_reasons';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'category',
        'description',
        'is_system',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'is_system' => 'boolean',
        'is_active' => 'boolean',
    ];
}
