<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceSequence extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_sequences';

    protected $fillable = [
        'business_id',
        'shop_id',
        'sequence_type',
        'sequence_year',
        'prefix_key',
        'last_number',
    ];

    protected function casts(): array
    {
        return [
            'shop_id' => 'integer',
            'sequence_year' => 'integer',
            'last_number' => 'integer',
        ];
    }
}
