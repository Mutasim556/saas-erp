<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Services\CustomerGroupService;

class StoreCustomerGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', CustomerGroup::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'name_bn' => ['nullable', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['required', Rule::in(CustomerGroupService::APPROVED_ICONS)],
            'color' => ['required', Rule::in(CustomerGroupService::APPROVED_COLORS)],
            'pricing_preference' => ['required', 'in:retail,wholesale,inherit'],
            'credit_preference' => ['required', 'in:none,recommended'],
            'is_default' => ['boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'status' => ['nullable', 'in:active,inactive,archived'],
        ];
    }
}
