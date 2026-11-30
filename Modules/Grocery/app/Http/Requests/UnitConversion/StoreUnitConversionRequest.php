<?php

namespace Modules\Grocery\Http\Requests\UnitConversion;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\UnitConversion;

class StoreUnitConversionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', UnitConversion::class);
    }

    public function rules(): array
    {
        return [
            'from_unit_id' => ['required', 'integer', 'different:to_unit_id'],
            'to_unit_id' => ['required', 'integer'],
            'numerator' => ['required', 'numeric', 'gt:0', 'max:1000000000000'],
            'denominator' => ['nullable', 'numeric', 'gt:0', 'max:1000000000000'],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ];
    }
}
