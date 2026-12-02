<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class PrintProfile extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_print_profiles';

    protected $fillable = [
        'business_id',
        'shop_id',
        'user_id',
        'profile_name',
        'paper_size',
        'printable_width_mm',
        'margin_mm',
        'font_size_pt',
        'default_language',
        'show_logo',
        'copy_count',
        'auto_open_print_dialog',
        'is_default',
    ];

    protected function casts(): array
    {
        return [
            'printable_width_mm' => 'float',
            'margin_mm' => 'float',
            'font_size_pt' => 'integer',
            'show_logo' => 'boolean',
            'copy_count' => 'integer',
            'auto_open_print_dialog' => 'boolean',
            'is_default' => 'boolean',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
