<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class StockAdjustmentReason extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_adjustment_reasons';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'adjustment_type',
        'requires_notes',
        'requires_evidence',
        'requires_approval',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'requires_notes' => 'boolean',
            'requires_evidence' => 'boolean',
            'requires_approval' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}
