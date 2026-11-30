<?php

namespace Modules\Grocery\Http\Requests\Unit;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;
use Modules\Grocery\Models\Unit;

class StoreUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', Unit::class);
    }

    public function rules(): array
    {
        $businessId = app(BusinessContextService::class)->resolve($this)?->id;

        return [
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'short_name' => [
                'required',
                'string',
                'max:30',
                Rule::unique('grocery_units', 'short_name')->where('business_id', $businessId),
            ],
            'short_name_bn' => ['nullable', 'string', 'max:30'],
            'code' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('grocery_units', 'code')->where('business_id', $businessId),
            ],
            'unit_type' => ['required', Rule::enum(UnitType::class)],
            'allow_decimal' => ['boolean'],
            'decimal_precision' => ['integer', 'min:0', 'max:4'],
            'is_base_unit' => ['boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'color' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', Rule::enum(CategoryStatus::class)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }
}
