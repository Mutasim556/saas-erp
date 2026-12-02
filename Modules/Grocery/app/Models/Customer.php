<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class Customer extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customers';

    protected $fillable = [
        'business_id',
        'customer_code',
        'identity_type',
        'customer_type',
        'customer_group_id',
        'is_walk_in',
        'name',
        'name_bn',
        'legal_organization_name',
        'primary_phone',
        'alternative_phone',
        'email',
        'website',
        'primary_contact_person',
        'image_path',
        'registration_shop_id',
        'preferred_shop_id',
        'preferred_language',
        'pricing_preference',
        'national_id',
        'date_of_birth',
        'gender',
        'address_line',
        'district',
        'area',
        'postal_code',
        'tax_id',
        'allow_credit',
        'credit_eligibility_requested',
        'credit_limit',
        'credit_period_days',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_walk_in' => 'boolean',
            'allow_credit' => 'boolean',
            'credit_eligibility_requested' => 'boolean',
            'credit_limit' => 'string',
            'credit_period_days' => 'integer',
            'date_of_birth' => 'date:Y-m-d',
        ];
    }

    public function customerGroup(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'customer_group_id');
    }

    public function groupHistory(): HasMany
    {
        return $this->hasMany(CustomerGroupMembershipHistory::class, 'customer_id')->latest('id');
    }

    public function registrationShop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'registration_shop_id');
    }

    public function preferredShop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'preferred_shop_id');
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(CustomerContact::class, 'customer_id');
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class, 'customer_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CustomerDocument::class, 'customer_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(CustomerAuditLog::class, 'customer_id')->latest('id');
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
