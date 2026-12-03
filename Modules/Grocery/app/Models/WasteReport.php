<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Modules\Business\Models\Warehouse;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class WasteReport extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_waste_reports';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'waste_ref',
        'waste_mode',
        'status',
        'report_date',
        'notes',
        'total_quantity',
        'total_recovered_quantity',
        'total_disposed_quantity',
        'total_loss_value',
        'reported_by',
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
        'report_date' => 'date:Y-m-d',
        'total_quantity' => 'decimal:6',
        'total_recovered_quantity' => 'decimal:6',
        'total_disposed_quantity' => 'decimal:6',
        'total_loss_value' => 'decimal:4',
        'approved_at' => 'datetime',
        'posted_at' => 'datetime',
        'rejected_at' => 'datetime',
    ];

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(WasteReportLine::class, 'waste_report_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(WasteReportAttachment::class, 'waste_report_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(WasteReportAuditLog::class, 'waste_report_id')->orderByDesc('performed_at');
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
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
