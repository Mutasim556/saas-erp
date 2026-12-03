<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ExpenseTemplate extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_expense_templates';

    protected $fillable = [
        'business_id',
        'name',
        'description',
        'description_bn',
        'category_id',
        'subcategory_id',
        'suggested_amount',
        'amount_type',
        'shop_id',
        'warehouse_id',
        'payee_name',
        'preferred_payment_method',
        'preferred_account_id',
        'suggested_frequency',
        'requires_attachment',
        'notes',
        'usage_count',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'suggested_amount' => 'decimal:2',
        'requires_attachment' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'category_id');
    }
}
