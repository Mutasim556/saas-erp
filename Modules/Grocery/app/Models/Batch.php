<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\BatchStatus;

class Batch extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_batches';

    protected $fillable = [
        'business_id',
        'variant_id',
        'batch_code',
        'manufacturer_batch_number',
        'manufacturing_date',
        'expiry_date',
        'status',
        'block_reason',
        'blocked_by',
        'blocked_at',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'manufacturing_date' => 'date',
            'expiry_date' => 'date',
            'status' => BatchStatus::class,
            'blocked_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function balances(): HasMany
    {
        return $this->hasMany(BatchStockBalance::class, 'batch_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(StockMovementBatchAllocation::class, 'batch_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
