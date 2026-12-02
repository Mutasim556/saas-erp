<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockTransferAuditLog extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_transfer_audit_logs';

    protected $fillable = [
        'business_id',
        'stock_transfer_id',
        'actor_id',
        'event',
        'metadata_json',
    ];

    protected function casts(): array
    {
        return [
            'metadata_json' => 'array',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
