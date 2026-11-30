<?php

namespace Modules\Grocery\Http\Requests\UnitConversion;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Grocery\Enums\CategoryStatus;

class UpdateUnitConversionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $conversion = $this->route('unitConversion');

        return $conversion && ($this->user()?->can('update', $conversion) ?? false);
    }

    public function rules(): array
    {
        return [
            'numerator' => ['required', 'numeric', 'gt:0', 'max:1000000000000'],
            'denominator' => ['nullable', 'numeric', 'gt:0', 'max:1000000000000'],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ];
    }
}
