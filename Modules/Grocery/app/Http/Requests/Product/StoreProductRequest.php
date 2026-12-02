<?php

namespace Modules\Grocery\Http\Requests\Product;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductType;
use Modules\Grocery\Models\Product;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', Product::class);
    }

    public function rules(): array
    {
        $businessId = app(BusinessContextService::class)->resolve($this)?->id;

        return [
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'code' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('grocery_products', 'code')->where('business_id', $businessId),
            ],
            'category_id' => [
                'required',
                'integer',
                Rule::exists('grocery_categories', 'id')->where('business_id', $businessId)->whereNull('parent_id'),
            ],
            'subcategory_id' => [
                'nullable',
                'integer',
                Rule::exists('grocery_categories', 'id')->where('business_id', $businessId)->where('parent_id', $this->input('category_id')),
            ],
            'brand_id' => [
                'nullable',
                'integer',
                Rule::exists('grocery_brands', 'id')->where('business_id', $businessId),
            ],
            'product_type' => ['required', Rule::enum(ProductType::class)],
            'base_unit_id' => [
                'required',
                'integer',
                Rule::exists('grocery_units', 'id')->where('business_id', $businessId),
            ],
            'net_content_quantity' => ['nullable', 'numeric', 'gt:0'],
            'net_content_unit_id' => [
                'nullable',
                'integer',
                Rule::exists('grocery_units', 'id')->where('business_id', $businessId),
            ],
            'track_batches' => ['boolean'],
            'track_expiry' => ['boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'description' => ['nullable', 'string', 'max:2000'],
            'status' => ['nullable', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
            'tax_profile_id' => ['nullable', 'integer', Rule::exists('grocery_tax_profiles', 'id')->where('business_id', $businessId)],
            'tax_inclusion_override' => ['nullable', Rule::in(['inherit', 'exclusive', 'inclusive'])],
            'product_units' => ['nullable', 'array'],
            'product_units.*.unit_id' => ['required', 'integer', Rule::exists('grocery_units', 'id')->where('business_id', $businessId)],
            'product_units.*.numerator' => ['required', 'numeric', 'gt:0'],
            'product_units.*.denominator' => ['nullable', 'numeric', 'gt:0'],
            'product_units.*.is_purchase_unit' => ['boolean'],
            'product_units.*.is_sales_unit' => ['boolean'],
            'product_units.*.is_default_purchase_unit' => ['boolean'],
            'product_units.*.is_default_sales_unit' => ['boolean'],
        ];
    }
}
