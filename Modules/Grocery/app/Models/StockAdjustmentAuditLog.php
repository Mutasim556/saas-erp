<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockAdjustmentAuditLog extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_adjustment_audit_logs';

    protected $fillable = [
        'business_id',
        'stock_adjustment_id',
        'actor_id',
        'event',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
