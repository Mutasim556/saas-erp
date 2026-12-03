<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class DamageReportAttachment extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_damage_report_attachments';

    protected $fillable = [
        'business_id',
        'damage_report_id',
        'file_path',
        'original_name',
        'mime_type',
        'uploaded_by',
    ];
}
