<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class SkuSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sku_settings';

    protected $fillable = [
        'business_id',
        'auto_generate',
        'allow_manual_override',
        'template',
        'prefix',
        'separator',
        'sequence_padding',
        'next_sequence',
    ];

    protected function casts(): array
    {
        return [
            'auto_generate' => 'boolean',
            'allow_manual_override' => 'boolean',
            'sequence_padding' => 'integer',
            'next_sequence' => 'integer',
        ];
    }
}
