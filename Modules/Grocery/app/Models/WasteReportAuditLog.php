<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WasteReportAuditLog extends Model
{
    public $timestamps = false;

    protected $table = 'grocery_waste_report_audit_logs';

    protected $fillable = [
        'waste_report_id',
        'business_id',
        'action',
        'from_status',
        'to_status',
        'notes',
        'metadata',
        'performed_by',
        'performed_at',
    ];

    protected $casts = [
        'metadata' => 'array',
        'performed_at' => 'datetime',
    ];

    public function performer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'performed_by');
    }
}
