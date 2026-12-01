<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\OpeningStockStatus;

class OpeningStock extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_opening_stocks';

    protected $fillable = [
        'business_id',
        'warehouse_id',
        'reference_number',
        'opening_date',
        'status',
        'notes',
        'movement_group_id',
        'idempotency_key',
        'reversal_reason',
        'created_by',
        'updated_by',
        'posted_by',
        'posted_at',
        'cancelled_by',
        'cancelled_at',
        'reversed_by',
        'reversed_at',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'opening_date' => 'date',
            'status' => OpeningStockStatus::class,
            'posted_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'reversed_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OpeningStockItem::class, 'opening_stock_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }

    public function canceller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function reverser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reversed_by');
    }
}
