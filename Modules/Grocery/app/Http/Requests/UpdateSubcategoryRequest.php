<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSubcategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $subcategory = $this->route('subcategory');

        return $this->user() !== null && $subcategory && $this->user()->can('update', $subcategory);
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
        $subcategory = $this->route('subcategory');

        return [
            'parent_id' => ['required', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'name_bn' => ['nullable', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('grocery_categories', 'code')
                    ->where('business_id', $subcategory?->business_id)
                    ->ignore($subcategory?->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', Rule::in(StoreCategoryRequest::ALLOWED_ICONS)],
            'color' => ['nullable', 'string', Rule::in(StoreCategoryRequest::ALLOWED_COLORS)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:99999'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }
}
