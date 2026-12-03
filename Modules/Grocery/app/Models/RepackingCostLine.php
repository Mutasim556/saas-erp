<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;

class RepackingCostLine extends Model
{
    protected $table = 'grocery_repacking_cost_lines';

    protected $fillable = [
        'repacking_order_id',
        'business_id',
        'category',
        'description',
        'amount',
        'is_capitalized',
        'reference',
    ];

    protected $casts = [
        'amount' => 'decimal:4',
        'is_capitalized' => 'boolean',
    ];
}
