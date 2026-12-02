<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerGroup extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_groups';

    protected $fillable = [
        'business_id',
        'group_code',
        'name',
        'name_bn',
        'slug',
        'description',
        'icon',
        'color',
        'pricing_preference',
        'credit_preference',
        'is_default',
        'display_order',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'display_order' => 'integer',
        ];
    }

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class, 'customer_group_id');
    }

    public function membershipHistory(): HasMany
    {
        return $this->hasMany(CustomerGroupMembershipHistory::class, 'to_group_id')->latest('id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
