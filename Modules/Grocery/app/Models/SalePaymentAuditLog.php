<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalePaymentAuditLog extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_sale_payment_audit_logs';

    protected $fillable = [
        'business_id',
        'sale_payment_id',
        'event',
        'previous_status',
        'new_status',
        'reason',
        'payload_json',
        'actor_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'payload_json' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
