<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierProduct extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_products';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'variant_id',
        'supplier_product_code',
        'preferred_purchase_unit_id',
        'minimum_order_quantity',
        'order_multiple',
        'lead_time_days',
        'is_preferred',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'minimum_order_quantity' => 'string',
            'order_multiple' => 'string',
            'lead_time_days' => 'integer',
            'is_preferred' => 'boolean',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function preferredPurchaseUnit(): BelongsTo
    {
        return $this->belongsTo(VariantUnit::class, 'preferred_purchase_unit_id');
    }
}
