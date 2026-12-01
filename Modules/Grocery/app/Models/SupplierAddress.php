<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierAddress extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_addresses';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'address_type',
        'division',
        'district',
        'upazila',
        'area',
        'postal_code',
        'address_line',
    ];

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }
}
