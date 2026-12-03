<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockCountAttempt extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_count_attempts';

    protected $fillable = [
        'business_id',
        'stock_count_item_id',
        'attempt_number',
        'attempt_type',
        'counted_quantity',
        'counted_by',
        'counted_at',
        'reason',
        'is_accepted',
    ];

    protected function casts(): array
    {
        return [
            'attempt_number' => 'integer',
            'counted_quantity' => 'string',
            'counted_at' => 'datetime',
            'is_accepted' => 'boolean',
        ];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(StockCountItem::class, 'stock_count_item_id');
    }

    public function countedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'counted_by');
    }
}
