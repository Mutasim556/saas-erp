<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class PaymentMethodAuditLog extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_payment_method_audit_logs';

    protected $fillable = [
        'business_id',
        'payment_method_id',
        'financial_account_id',
        'event',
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
