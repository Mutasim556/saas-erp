<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class PosDraft extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_pos_drafts';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'cashier_user_id',
        'customer_id',
        'pricing_mode',
        'invoice_discount_type',
        'invoice_discount_input',
        'invoice_discount_amount',
        'invoice_discount_reason_id',
        'invoice_discount_reason',
        'invoice_discount_note',
        'discount_approval_id',
        'included_tax_total',
        'additional_tax_total',
        'total_tax',
        'net_sales_excluding_tax',
        'final_payable_total',
        'tax_summary_json',
        'workspace_key',
        'notes',
        'version',
        'last_synced_at',
    ];

    protected function casts(): array
    {
        return [
            'invoice_discount_input' => 'string',
            'invoice_discount_amount' => 'string',
            'included_tax_total' => 'string',
            'additional_tax_total' => 'string',
            'total_tax' => 'string',
            'net_sales_excluding_tax' => 'string',
            'final_payable_total' => 'string',
            'tax_summary_json' => 'array',
            'version' => 'integer',
            'last_synced_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(PosDraftItem::class, 'pos_draft_id')->orderBy('sort_order')->orderBy('id');
    }
}
