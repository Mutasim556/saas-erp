<?php

namespace Modules\Business\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;

class Warehouse extends Model
{
    protected $fillable = [
        'name',
        'name_bn',
        'code',
        'type',
        'phone',
        'email',
        'address',
        'division',
        'district',
        'upazila',
        'postal_code',
        'is_default',
        'is_sellable',
        'description',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'type' => WarehouseType::class,
            'status' => WarehouseStatus::class,
            'is_default' => 'boolean',
            'is_sellable' => 'boolean',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', WarehouseStatus::Active->value);
    }

    public function scopeForShop(Builder $query, int $shopId): Builder
    {
        return $query->where('shop_id', $shopId);
    }

    public function scopeIndependent(Builder $query): Builder
    {
        return $query->whereNull('shop_id');
    }

    public function scopeSellable(Builder $query): Builder
    {
        return $query->where('is_sellable', true);
    }

    public function isActive(): bool
    {
        return $this->status === WarehouseStatus::Active;
    }
}
