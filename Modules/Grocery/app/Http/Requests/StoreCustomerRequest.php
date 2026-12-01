<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Modules\Grocery\Models\Customer;

class StoreCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', Customer::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'identity_type' => ['required', 'in:individual,organization'],
            'customer_type' => ['required', 'in:retail,wholesale,corporate,vip'],
            'customer_group_id' => ['nullable', 'integer'],
            'is_walk_in' => ['boolean'],
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'legal_organization_name' => ['nullable', 'string', 'max:200'],
            'primary_phone' => ['nullable', 'string', 'max:40'],
            'alternative_phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:150'],
            'website' => ['nullable', 'string', 'max:255'],
            'primary_contact_person' => ['nullable', 'string', 'max:150'],
            'registration_shop_id' => ['nullable', 'integer'],
            'preferred_shop_id' => ['nullable', 'integer'],
            'preferred_language' => ['nullable', 'in:en,bn'],
            'pricing_preference' => ['nullable', 'in:retail,wholesale'],
            'national_id' => ['nullable', 'string', 'max:60'],
            'date_of_birth' => ['nullable', 'date', 'before_or_equal:today'],
            'gender' => ['nullable', 'in:male,female,other'],
            'address_line' => ['nullable', 'string', 'max:500'],
            'district' => ['nullable', 'string', 'max:100'],
            'area' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'tax_id' => ['nullable', 'string', 'max:100'],
            'allow_credit' => ['boolean'],
            'credit_eligibility_requested' => ['boolean'],
            'credit_limit' => ['nullable', 'numeric', 'gte:0'],
            'credit_period_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'status' => ['nullable', 'in:active,inactive,archived'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'image' => ['nullable', 'image', 'max:2048'],
        ];
    }
}
