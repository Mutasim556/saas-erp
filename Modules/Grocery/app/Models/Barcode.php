<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\BarcodeSymbology;
use Modules\Grocery\Enums\CategoryStatus;

class Barcode extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_barcodes';

    protected $fillable = [
        'business_id',
        'variant_id',
        'variant_unit_id',
        'barcode',
        'symbology',
        'source',
        'is_primary',
        'status',
        'description',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'barcode' => 'string',
            'symbology' => BarcodeSymbology::class,
            'is_primary' => 'boolean',
            'status' => CategoryStatus::class,
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function variantUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'variant_unit_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }
}
