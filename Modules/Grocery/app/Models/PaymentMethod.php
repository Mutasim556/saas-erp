<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class PaymentMethod extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_payment_methods';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'method_type',
        'requires_reference',
        'requires_clearance',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'requires_reference' => 'boolean',
            'requires_clearance' => 'boolean',
        ];
    }
}
