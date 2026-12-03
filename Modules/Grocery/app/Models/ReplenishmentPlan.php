<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Models\Warehouse;

class ReplenishmentPlan extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_replenishment_plans';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'plan_ref',
        'title',
        'status',
        'plan_date',
        'total_products',
        'total_transfer_qty',
        'total_purchase_qty',
        'estimated_budget',
        'notes',
        'created_by',
        'approved_by',
        'approved_at',
    ];

    protected $casts = [
        'plan_date' => 'date:Y-m-d',
        'total_transfer_qty' => 'decimal:6',
        'total_purchase_qty' => 'decimal:6',
        'estimated_budget' => 'decimal:2',
        'approved_at' => 'datetime',
    ];

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(ReplenishmentPlanItem::class, 'plan_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
