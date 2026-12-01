<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierOpeningBalanceItem extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_opening_balance_items';

    protected $fillable = [
        'business_id',
        'opening_balance_id',
        'item_type',
        'reference_no',
        'original_date',
        'due_date',
        'original_amount',
        'settled_amount',
        'remaining_amount',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'original_date' => 'date',
            'due_date' => 'date',
            'original_amount' => 'string',
            'settled_amount' => 'string',
            'remaining_amount' => 'string',
        ];
    }

    public function openingBalance(): BelongsTo
    {
        return $this->belongsTo(SupplierOpeningBalance::class, 'opening_balance_id');
    }
}
