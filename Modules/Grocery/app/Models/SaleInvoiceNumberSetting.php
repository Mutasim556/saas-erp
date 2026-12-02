<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceNumberSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_number_settings';

    protected $fillable = [
        'business_id',
        'shop_id',
        'draft_prefix',
        'invoice_prefix',
        'include_shop_code',
        'include_year',
        'sequence_padding',
        'scope',
        'reset_yearly',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'include_shop_code' => 'boolean',
            'include_year' => 'boolean',
            'sequence_padding' => 'integer',
            'reset_yearly' => 'boolean',
        ];
    }
}
