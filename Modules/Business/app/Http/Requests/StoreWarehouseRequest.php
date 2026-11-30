<?php

namespace Modules\Business\Http\Requests;

use App\Support\PhoneNormalizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;

class StoreWarehouseRequest extends FormRequest
{
    public function authorize(): bool
    {
        $business = app(BusinessContextService::class)->resolve($this);

        return $this->user() !== null && $business && $this->user()->can('create', [Warehouse::class, $business]);
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('phone')) {
            $this->merge([
                'phone' => PhoneNormalizer::normalize($this->input('phone')),
            ]);
        }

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
            'shop_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'name_bn' => ['nullable', 'string', 'max:255'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('warehouses', 'code')->where('business_id', $business?->id),
            ],
            'type' => ['required', Rule::enum(WarehouseType::class)],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.PhoneNormalizer::validationRegex()],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:1000'],
            'division' => ['nullable', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'upazila' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'is_default' => ['sometimes', 'boolean'],
            'is_sellable' => ['sometimes', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in([WarehouseStatus::Active->value, WarehouseStatus::Inactive->value])],
        ];
    }
}
