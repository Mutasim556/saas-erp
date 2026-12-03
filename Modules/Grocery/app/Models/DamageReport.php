<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class DamageReport extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_damage_reports';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'damage_number',
        'report_date',
        'discovery_date',
        'source_type',
        'source_id',
        'source_reference',
        'document_status',
        'disposition_status',
        'total_carrying_value',
        'total_written_off_value',
        'has_unknown_cost',
        'notes',
        'inspection_findings',
        'reported_by',
        'inspected_by',
        'inspected_at',
        'approved_by',
        'approved_at',
        'version',
        'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'report_date' => 'datetime',
            'discovery_date' => 'datetime',
            'inspected_at' => 'datetime',
            'approved_at' => 'datetime',
            'has_unknown_cost' => 'boolean',
            'version' => 'integer',
            'total_carrying_value' => 'string',
            'total_written_off_value' => 'string',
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

    public function reportedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    public function inspectedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'inspected_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(DamageReportLine::class, 'damage_report_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(DamageReportAttachment::class, 'damage_report_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(DamageReportAuditLog::class, 'damage_report_id')->orderByDesc('id');
    }
}
