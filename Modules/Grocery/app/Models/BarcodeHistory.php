<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class BarcodeHistory extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_barcode_histories';

    protected $fillable = [
        'business_id',
        'barcode_id',
        'variant_id',
        'previous_barcode',
        'new_barcode',
        'reason',
        'changed_by',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function barcode(): BelongsTo
    {
        return $this->belongsTo(Barcode::class, 'barcode_id');
    }
}
