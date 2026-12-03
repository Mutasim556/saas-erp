<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class ExpiryWriteOffAuditLog extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_expiry_write_off_audit_logs';

    protected $fillable = [
        'business_id',
        'expiry_write_off_id',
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
