<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceAuditLog extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_sale_invoice_audit_logs';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'event',
        'previous_status',
        'new_status',
        'metadata',
        'reason',
        'actor_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
