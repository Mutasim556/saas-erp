<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class BarcodeSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_barcode_settings';

    protected $fillable = [
        'business_id',
        'prefix',
        'sequence_padding',
        'default_symbology',
        'auto_generate',
        'next_sequence',
    ];

    protected function casts(): array
    {
        return [
            'sequence_padding' => 'integer',
            'auto_generate' => 'boolean',
            'next_sequence' => 'integer',
        ];
    }
}
