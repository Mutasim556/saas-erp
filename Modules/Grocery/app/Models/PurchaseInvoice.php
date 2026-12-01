<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class PurchaseInvoice extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_invoices';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'invoice_number',
        'supplier_invoice_number',
        'external_reference',
        'purchasing_shop_id',
        'receiving_warehouse_id',
        'invoice_date',
        'expected_delivery_date',
        'due_date',
        'purchase_origin_type',
        'payment_arrangement',
        'credit_period_days_snapshot',
        'currency',
        'subtotal',
        'discount_total',
        'tax_total',
        'supplier_billed_expense_total',
        'supplier_invoice_total',
        'document_status',
        'notes',
        'created_by',
        'updated_by',
        'posted_by',
        'posted_at',
        'cancelled_by',
        'cancelled_at',
        'cancellation_reason',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'invoice_date' => 'date',
            'expected_delivery_date' => 'date',
            'due_date' => 'date',
            'credit_period_days_snapshot' => 'integer',
            'subtotal' => 'string',
            'discount_total' => 'string',
            'tax_total' => 'string',
            'supplier_billed_expense_total' => 'string',
            'supplier_invoice_total' => 'string',
            'posted_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function purchasingShop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'purchasing_shop_id');
    }

    public function receivingWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'receiving_warehouse_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function items(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PurchaseInvoiceItem::class, 'purchase_invoice_id')->orderBy('line_number');
    }

    public function expenses(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PurchaseInvoiceExpense::class, 'purchase_invoice_id');
    }
}
