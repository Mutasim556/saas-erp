<?php

namespace Modules\Business\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\MembershipStatus;

class Business extends Model
{
    protected $fillable = [
        'name',
        'name_bn',
        'slug',
        'email',
        'phone',
        'logo',
        'address',
        'division',
        'district',
        'postal_code',
        'country_code',
        'currency',
        'timezone',
        'locale',
        'trade_license_no',
        'bin_number',
        'tin_number',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'status' => BusinessStatus::class,
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(BusinessUser::class);
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'business_users')
            ->using(BusinessUser::class)
            ->withPivot(['role', 'status', 'joined_at'])
            ->withTimestamps();
    }

    public function owners(): BelongsToMany
    {
        return $this->users()
            ->wherePivot('role', BusinessRole::Owner->value)
            ->wherePivot('status', MembershipStatus::Active->value);
    }

    public function activeMembers(): BelongsToMany
    {
        return $this->users()
            ->wherePivot('status', MembershipStatus::Active->value);
    }

    public function shops(): HasMany
    {
        return $this->hasMany(Shop::class);
    }

    public function primaryShop(): ?Shop
    {
        return $this->shops()
            ->where('status', \Modules\Business\Enums\ShopStatus::Active->value)
            ->where('is_primary', true)
            ->first();
    }

    public function warehouses(): HasMany
    {
        return $this->hasMany(Warehouse::class);
    }

    public function isActive(): bool
    {
        return $this->status === BusinessStatus::Active;
    }
}
