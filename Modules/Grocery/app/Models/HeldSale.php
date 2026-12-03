<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class HeldSale extends Model
{
    use BelongsToBusiness;
    use SoftDeletes;

    protected $table = 'grocery_held_sales';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'customer_id',
        'hold_number',
        'draft_reference',
        'hold_note',
        'customer_name',
        'customer_phone',
        'pricing_mode',
        'items_count',
        'estimated_total',
        'cart_snapshot_json',
        'status',
        'held_by',
        'original_cashier_id',
        'resumed_by',
        'held_at',
        'resumed_at',
        'cancelled_by',
        'cancelled_at',
        'cancel_reason',
        'expires_at',
        'sale_invoice_id',
        'version',
        'deleted_by',
        'delete_reason',
        'previous_status',
    ];

    protected function casts(): array
    {
        return [
            'cart_snapshot_json' => 'array',
            'items_count' => 'integer',
            'estimated_total' => 'string',
            'held_at' => 'datetime',
            'resumed_at' => 'datetime',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function heldBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'held_by');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function originalCashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'original_cashier_id');
    }

    public function resumedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resumed_by');
    }

    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function saleInvoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(HeldSaleAuditLog::class, 'held_sale_id')->orderByDesc('id');
    }
}
