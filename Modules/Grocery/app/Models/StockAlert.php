<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class StockAlert extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_stock_alerts';

    protected $fillable = [
        'business_id',
        'variant_id',
        'stock_policy_id',
        'monitoring_scope_type',
        'monitoring_scope_id',
        'severity',
        'alert_type',
        'monitored_quantity',
        'applicable_threshold',
        'recommended_quantity',
        'status',
        'first_detected_at',
        'last_evaluated_at',
        'acknowledged_by',
        'acknowledged_at',
        'resolved_at',
        'resolution_reason',
    ];

    protected function casts(): array
    {
        return [
            'monitored_quantity' => 'string',
            'applicable_threshold' => 'string',
            'recommended_quantity' => 'string',
            'first_detected_at' => 'datetime',
            'last_evaluated_at' => 'datetime',
            'acknowledged_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function policy(): BelongsTo
    {
        return $this->belongsTo(StockPolicy::class, 'stock_policy_id');
    }

    public function acknowledger(): BelongsTo
    {
        return $this->belongsTo(User::class, 'acknowledged_by');
    }
}
