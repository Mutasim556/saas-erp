<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class PrintAuditLog extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_print_audit_logs';

    protected $fillable = [
        'business_id',
        'shop_id',
        'user_id',
        'document_type',
        'document_id',
        'document_reference',
        'event_type',
        'paper_size',
        'language',
        'copy_type',
        'copy_count',
        'metadata_json',
    ];

    protected function casts(): array
    {
        return [
            'copy_count' => 'integer',
            'metadata_json' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }
}
