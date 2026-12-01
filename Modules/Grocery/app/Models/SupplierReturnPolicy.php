<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierReturnPolicy extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_return_policies';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'accepts_damaged',
        'accepts_defective',
        'accepts_expired',
        'accepts_near_expiry',
        'near_expiry_days',
        'supports_replacement',
        'supports_refund',
        'supports_credit_note',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'accepts_damaged' => 'boolean',
            'accepts_defective' => 'boolean',
            'accepts_expired' => 'boolean',
            'accepts_near_expiry' => 'boolean',
            'near_expiry_days' => 'integer',
            'supports_replacement' => 'boolean',
            'supports_refund' => 'boolean',
            'supports_credit_note' => 'boolean',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }
}
