<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class DamageReportLine extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_damage_report_lines';

    protected $fillable = [
        'business_id',
        'damage_report_id',
        'product_id',
        'variant_id',
        'unit_id',
        'batch_id',
        'damage_reason_id',
        'entered_quantity',
        'conversion_factor',
        'base_quantity',
        'verified_quantity',
        'recovered_quantity',
        'supplier_returned_quantity',
        'written_off_quantity',
        'severity',
        'disposition',
        'is_existing_restricted_stock',
        'is_recovery_eligible',
        'unit_cost',
        'carrying_value',
        'written_off_value',
        'purchase_return_id',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'is_existing_restricted_stock' => 'boolean',
            'is_recovery_eligible' => 'boolean',
            'entered_quantity' => 'string',
            'conversion_factor' => 'string',
            'base_quantity' => 'string',
            'verified_quantity' => 'string',
            'recovered_quantity' => 'string',
            'supplier_returned_quantity' => 'string',
            'written_off_quantity' => 'string',
            'unit_cost' => 'string',
            'carrying_value' => 'string',
            'written_off_value' => 'string',
        ];
    }

    public function report(): BelongsTo
    {
        return $this->belongsTo(DamageReport::class, 'damage_report_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class, 'batch_id');
    }

    public function reason(): BelongsTo
    {
        return $this->belongsTo(DamageReason::class, 'damage_reason_id');
    }

    public function getUnresolvedQuantityAttribute(): string
    {
        $base = (float) ($this->verified_quantity ?? $this->base_quantity);
        $resolved = (float) $this->recovered_quantity + (float) $this->supplier_returned_quantity + (float) $this->written_off_quantity;
        return number_format(max(0.0, $base - $resolved), 6, '.', '');
    }
}
