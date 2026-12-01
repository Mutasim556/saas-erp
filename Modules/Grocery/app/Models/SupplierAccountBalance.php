<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierAccountBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_account_balances';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'currency',
        'net_balance',
        'last_transaction_id',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'net_balance' => 'string',
            'version' => 'integer',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }
}
