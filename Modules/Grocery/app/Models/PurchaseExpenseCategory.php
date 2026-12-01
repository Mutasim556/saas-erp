<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class PurchaseExpenseCategory extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_expense_categories';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'description',
        'default_cost_treatment',
        'default_allocation_method',
        'status',
        'created_by',
        'updated_by',
    ];
}
