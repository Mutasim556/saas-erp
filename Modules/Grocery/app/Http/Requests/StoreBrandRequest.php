<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Brand;

class StoreBrandRequest extends FormRequest
{
    public function authorize(): bool
    {
        $business = app(BusinessContextService::class)->resolve($this);

        return $this->user() !== null && $business && $this->user()->can('create', [Brand::class, $business]);
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('code')) {
            $this->merge([
                'code' => strtoupper(trim((string) $this->input('code'))),
            ]);
        }
    }

    public function rules(): array
    {
        $business = app(BusinessContextService::class)->resolve($this);

        return [
            'name' => ['required', 'string', 'max:255'],
            'name_bn' => ['nullable', 'string', 'max:255'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('grocery_brands', 'code')->where('business_id', $business?->id),
            ],
            'manufacturer' => ['nullable', 'string', 'max:255'],
            'country_code' => ['nullable', 'string', 'size:2'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'color' => ['nullable', 'string', Rule::in(StoreCategoryRequest::ALLOWED_COLORS)],
            'description' => ['nullable', 'string', 'max:1000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:99999'],
            'status' => ['sometimes', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }
}
