<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Support\Facades\Gate;
use Modules\Grocery\Models\CustomerGroup;

class UpdateCustomerGroupRequest extends StoreCustomerGroupRequest
{
    public function authorize(): bool
    {
        $group = $this->route('customerGroup');

        return $group instanceof CustomerGroup && Gate::allows('update', $group);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = parent::rules();
        $rules['status'] = ['required', 'in:active,inactive,archived'];

        return $rules;
    }
}
