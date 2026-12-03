<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class ExpiryWriteOff extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_expiry_write_offs';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'write_off_number',
        'request_date',
        'document_status',
        'approval_status',
        'disposal_status',
        'total_provisional_value',
        'total_posted_loss',
        'has_unknown_cost',
        'disposal_method',
        'disposal_location',
        'disposal_date',
        'notes',
        'requested_by',
        'approved_by',
        'approved_at',
        'posted_by',
        'posted_at',
        'version',
        'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'request_date' => 'datetime',
            'disposal_date' => 'date:Y-m-d',
            'approved_at' => 'datetime',
            'posted_at' => 'datetime',
            'has_unknown_cost' => 'boolean',
            'version' => 'integer',
            'total_provisional_value' => 'string',
            'total_posted_loss' => 'string',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function postedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(ExpiryWriteOffLine::class, 'expiry_write_off_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(ExpiryWriteOffAuditLog::class, 'expiry_write_off_id')->orderByDesc('id');
    }
}
