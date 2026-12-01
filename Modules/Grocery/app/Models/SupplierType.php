<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierType extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_types';

    protected $fillable = ['business_id', 'code', 'name', 'name_bn', 'status'];
}
