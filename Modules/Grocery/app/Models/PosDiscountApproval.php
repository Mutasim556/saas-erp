<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class PosDiscountApproval extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_pos_discount_approvals';

    protected $fillable = [
        'business_id',
        'shop_id',
        'pos_draft_id',
        'draft_version',
        'scope',
        'draft_line_id',
        'approved_discount_type',
        'approved_discount_value',
        'approved_discount_amount',
        'payload_hash',
        'reason',
        'status',
        'requested_by',
        'approved_by',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'draft_version' => 'integer',
            'approved_discount_value' => 'string',
            'approved_discount_amount' => 'string',
            'approved_at' => 'datetime',
        ];
    }
}
