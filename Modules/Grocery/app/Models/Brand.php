<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Grocery\Enums\CategoryStatus;

class Brand extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_brands';

    protected $fillable = [
        'name',
        'name_bn',
        'code',
        'slug',
        'manufacturer',
        'country_code',
        'website',
        'logo',
        'color',
        'description',
        'sort_order',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'status' => CategoryStatus::class,
            'sort_order' => 'integer',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', CategoryStatus::Active->value);
    }

    public function isActive(): bool
    {
        return $this->status === CategoryStatus::Active;
    }
}
