<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class ExpiryNotification extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_expiry_notifications';

    protected $fillable = [
        'business_id',
        'recipient_id',
        'batch_id',
        'variant_id',
        'warehouse_id',
        'expiry_date',
        'warning_stage',
        'dedup_key',
        'affected_quantity',
        'evaluated_at',
        'read_at',
    ];

    protected function casts(): array
    {
        return [
            'expiry_date' => 'date',
            'affected_quantity' => 'string',
            'evaluated_at' => 'datetime',
            'read_at' => 'datetime',
        ];
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }
}
