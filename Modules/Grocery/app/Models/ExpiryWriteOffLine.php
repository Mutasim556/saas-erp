<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class ExpiryWriteOffLine extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_expiry_write_off_lines';

    protected $fillable = [
        'business_id',
        'expiry_write_off_id',
        'product_id',
        'variant_id',
        'batch_id',
        'unit_id',
        'entered_quantity',
        'conversion_factor',
        'base_quantity',
        'supplier_returned_quantity',
        'written_off_quantity',
        'unit_cost',
        'provisional_value',
        'posted_loss',
        'purchase_return_id',
        'reason',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'entered_quantity' => 'string',
            'conversion_factor' => 'string',
            'base_quantity' => 'string',
            'supplier_returned_quantity' => 'string',
            'written_off_quantity' => 'string',
            'unit_cost' => 'string',
            'provisional_value' => 'string',
            'posted_loss' => 'string',
        ];
    }

    public function writeOff(): BelongsTo
    {
        return $this->belongsTo(ExpiryWriteOff::class, 'expiry_write_off_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }

    public function getUnresolvedQuantityAttribute(): string
    {
        $resolved = bcadd((string) $this->supplier_returned_quantity, (string) $this->written_off_quantity, 6);
        $rem = bcsub((string) $this->base_quantity, $resolved, 6);
        return bccomp($rem, '0', 6) < 0 ? '0.000000' : $rem;
    }
}
