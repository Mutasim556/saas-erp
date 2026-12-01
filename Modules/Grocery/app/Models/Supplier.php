<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Modules\Business\Concerns\BelongsToBusiness;

class Supplier extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_suppliers';

    protected $fillable = [
        'business_id',
        'supplier_type_id',
        'supplier_code',
        'name',
        'name_bn',
        'legal_business_name',
        'primary_phone',
        'alternative_phone',
        'email',
        'website',
        'trade_license_number',
        'bin_number',
        'tin_number',
        'payment_terms_type',
        'credit_period_days',
        'credit_limit',
        'default_lead_time_days',
        'is_preferred',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'credit_period_days' => 'integer',
            'credit_limit' => 'string',
            'default_lead_time_days' => 'integer',
            'is_preferred' => 'boolean',
        ];
    }

    public function supplierType(): BelongsTo
    {
        return $this->belongsTo(SupplierType::class, 'supplier_type_id');
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(SupplierContact::class, 'supplier_id');
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(SupplierAddress::class, 'supplier_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(SupplierProduct::class, 'supplier_id');
    }

    public function returnPolicy(): HasOne
    {
        return $this->hasOne(SupplierReturnPolicy::class, 'supplier_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
