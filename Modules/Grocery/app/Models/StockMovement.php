<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\StockMovementType;

class StockMovement extends Model
{
    use BelongsToBusiness;

    public const UPDATED_AT = null;

    protected $table = 'grocery_stock_movements';

    protected $fillable = [
        'business_id',
        'variant_id',
        'warehouse_id',
        'movement_type',
        'direction',
        'quantity',
        'unit_id',
        'conversion_numerator',
        'conversion_denominator',
        'base_unit_id',
        'base_quantity',
        'movement_group_id',
        'source_type',
        'source_id',
        'source_line_id',
        'reversal_of_id',
        'idempotency_key',
        'payload_hash',
        'occurred_at',
        'posted_at',
        'notes',
        'created_by',
    ];

    protected static function booted(): void
    {
        static::updating(function () {
            throw new LogicException('Posted stock movements are immutable and cannot be updated.');
        });

        static::deleting(function () {
            throw new LogicException('Posted stock movements are immutable and cannot be deleted.');
        });
    }

    protected function casts(): array
    {
        return [
            'movement_type' => StockMovementType::class,
            'quantity' => 'string',
            'conversion_numerator' => 'string',
            'conversion_denominator' => 'string',
            'base_quantity' => 'string',
            'occurred_at' => 'datetime',
            'posted_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }

    public function baseUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'base_unit_id');
    }

    public function reversalOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reversal_of_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function batchAllocations(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(StockMovementBatchAllocation::class, 'stock_movement_id');
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
