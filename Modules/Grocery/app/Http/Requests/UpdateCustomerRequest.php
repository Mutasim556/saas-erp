<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Support\Facades\Gate;
use Modules\Grocery\Models\Customer;

class UpdateCustomerRequest extends StoreCustomerRequest
{
    public function authorize(): bool
    {
        $customer = $this->route('customer');

        return $customer instanceof Customer && Gate::allows('update', $customer);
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
