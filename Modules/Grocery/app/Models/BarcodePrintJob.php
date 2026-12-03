<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class BarcodePrintJob extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_barcode_print_jobs';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'job_ref',
        'source_type',
        'source_id',
        'template_id',
        'template_version',
        'printer_profile_id',
        'status',
        'total_products',
        'total_labels',
        'reprint_count',
        'requested_by',
    ];

    public function template(): BelongsTo
    {
        return $this->belongsTo(BarcodeLabelTemplate::class, 'template_id');
    }

    public function printerProfile(): BelongsTo
    {
        return $this->belongsTo(BarcodePrinterProfile::class, 'printer_profile_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(BarcodePrintJobItem::class, 'print_job_id');
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }
}
