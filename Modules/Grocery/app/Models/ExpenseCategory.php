<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ExpenseCategory extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_expense_categories';

    protected $fillable = [
        'business_id',
        'parent_id',
        'code',
        'name',
        'name_bn',
        'classification',
        'icon',
        'color',
        'requires_approval',
        'requires_attachment',
        'is_system',
        'is_active',
        'sort_order',
        'description',
        'created_by',
    ];

    protected $casts = [
        'requires_approval' => 'boolean',
        'requires_attachment' => 'boolean',
        'is_system' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(ExpenseLine::class, 'category_id');
    }
}
