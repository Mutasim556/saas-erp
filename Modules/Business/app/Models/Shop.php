<?php

namespace Modules\Business\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\ShopType;

class Shop extends Model
{
    protected $fillable = [
        'name',
        'name_bn',
        'code',
        'slug',
        'type',
        'phone',
        'email',
        'logo',
        'address',
        'division',
        'district',
        'upazila',
        'postal_code',
        'is_primary',
        'status',
        'opened_at',
    ];

    protected function casts(): array
    {
        return [
            'type' => ShopType::class,
            'status' => ShopStatus::class,
            'is_primary' => 'boolean',
            'opened_at' => 'date',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function warehouses(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Warehouse::class);
    }

    public function defaultWarehouse(): ?Warehouse
    {
        return $this->warehouses()
            ->where('status', \Modules\Business\Enums\WarehouseStatus::Active->value)
            ->where('is_default', true)
            ->where('is_sellable', true)
            ->first();
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', ShopStatus::Active->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }

    public function isActive(): bool
    {
        return $this->status === ShopStatus::Active;
    }
}
