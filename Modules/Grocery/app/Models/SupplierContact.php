<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierContact extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_contacts';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'name',
        'designation',
        'mobile',
        'email',
        'is_primary',
        'status',
    ];

    protected function casts(): array
    {
        return ['is_primary' => 'boolean'];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }
}
