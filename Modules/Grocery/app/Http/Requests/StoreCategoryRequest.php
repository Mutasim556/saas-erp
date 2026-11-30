<?php

namespace Modules\Grocery\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Category;

class StoreCategoryRequest extends FormRequest
{
    public const ALLOWED_ICONS = [
        'Package', 'Wheat', 'Bean', 'Droplet', 'Leaf', 'Milk', 'CupSoda',
        'Cookie', 'Apple', 'Carrot', 'Fish', 'ShoppingBasket', 'House', 'Sparkles',
    ];

    public const ALLOWED_COLORS = [
        'emerald', 'indigo', 'amber', 'blue', 'orange', 'red', 'pink', 'cyan', 'violet',
    ];

    public function authorize(): bool
    {
        $business = app(BusinessContextService::class)->resolve($this);

        return $this->user() !== null && $business && $this->user()->can('create', [Category::class, $business]);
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
                Rule::unique('grocery_categories', 'code')->where('business_id', $business?->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', Rule::in(self::ALLOWED_ICONS)],
            'color' => ['nullable', 'string', Rule::in(self::ALLOWED_COLORS)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:99999'],
            'status' => ['sometimes', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }
}
