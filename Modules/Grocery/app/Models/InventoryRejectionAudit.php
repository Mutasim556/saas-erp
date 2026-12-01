<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class InventoryRejectionAudit extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_inventory_rejection_audits';

    protected $fillable = [
        'business_id',
        'actor_id',
        'warehouse_id',
        'variant_id',
        'operation_type',
        'requested_quantity',
        'error_code',
        'rejection_reason',
        'source_reference',
    ];

    protected function casts(): array
    {
        return [
            'requested_quantity' => 'string',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
