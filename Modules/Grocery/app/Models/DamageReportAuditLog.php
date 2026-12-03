<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class DamageReportAuditLog extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_damage_report_audit_logs';

    protected $fillable = [
        'business_id',
        'damage_report_id',
        'actor_id',
        'event',
        'notes',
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
