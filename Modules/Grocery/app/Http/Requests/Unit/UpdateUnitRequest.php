<?php

namespace Modules\Grocery\Http\Requests\Unit;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;

class UpdateUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        $unit = $this->route('unit');

        return $unit && ($this->user()?->can('update', $unit) ?? false);
    }

    public function rules(): array
    {
        $businessId = app(BusinessContextService::class)->resolve($this)?->id;
        $unitId = $this->route('unit')?->id;

        return [
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'short_name' => [
                'required',
                'string',
                'max:30',
                Rule::unique('grocery_units', 'short_name')
                    ->where('business_id', $businessId)
                    ->ignore($unitId),
            ],
            'short_name_bn' => ['nullable', 'string', 'max:30'],
            'code' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('grocery_units', 'code')
                    ->where('business_id', $businessId)
                    ->ignore($unitId),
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
