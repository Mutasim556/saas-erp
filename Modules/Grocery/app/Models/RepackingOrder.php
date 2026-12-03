<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Business\Models\Warehouse;

class RepackingOrder extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_repacking_orders';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'template_id',
        'template_version',
        'repack_ref',
        'status',
        'quality_status',
        'repack_date',
        'notes',
        'total_source_content',
        'total_finished_content',
        'total_reusable_remainder',
        'total_waste_content',
        'total_source_cost',
        'total_packaging_cost',
        'total_processing_cost',
        'total_waste_loss',
        'total_finished_value',
        'created_by',
        'approved_by',
        'approved_at',
        'posted_by',
        'posted_at',
        'rejected_by',
        'rejected_at',
        'rejection_reason',
        'idempotency_key',
    ];

    protected $casts = [
        'repack_date' => 'date:Y-m-d',
        'total_source_content' => 'decimal:6',
        'total_finished_content' => 'decimal:6',
        'total_reusable_remainder' => 'decimal:6',
        'total_waste_content' => 'decimal:6',
        'total_source_cost' => 'decimal:4',
        'total_packaging_cost' => 'decimal:4',
        'total_processing_cost' => 'decimal:4',
        'total_waste_loss' => 'decimal:4',
        'total_finished_value' => 'decimal:4',
        'approved_at' => 'datetime',
        'posted_at' => 'datetime',
        'rejected_at' => 'datetime',
    ];

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(RepackingTemplate::class, 'template_id');
    }

    public function sourceLines(): HasMany
    {
        return $this->hasMany(RepackingSourceLine::class, 'repacking_order_id');
    }

    public function outputLines(): HasMany
    {
        return $this->hasMany(RepackingOutputLine::class, 'repacking_order_id');
    }

    public function packagingLines(): HasMany
    {
        return $this->hasMany(RepackingPackagingLine::class, 'repacking_order_id');
    }

    public function costLines(): HasMany
    {
        return $this->hasMany(RepackingCostLine::class, 'repacking_order_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(RepackingAuditLog::class, 'repacking_order_id')->orderByDesc('performed_at');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }
}
