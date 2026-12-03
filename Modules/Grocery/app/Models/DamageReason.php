<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class DamageReason extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_damage_reasons';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'is_active',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function lines(): HasMany
    {
        return $this->hasMany(DamageReportLine::class, 'damage_reason_id');
    }
}
