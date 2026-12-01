<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerGroupMembershipHistory extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_customer_group_membership_history';

    protected $fillable = [
        'business_id',
        'customer_id',
        'from_group_id',
        'to_group_id',
        'actor_id',
        'reason',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function fromGroup(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'from_group_id');
    }

    public function toGroup(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'to_group_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
