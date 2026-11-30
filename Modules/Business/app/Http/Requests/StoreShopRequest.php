<?php

namespace Modules\Business\Http\Requests;

use App\Support\PhoneNormalizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\ShopType;
use Modules\Business\Services\BusinessContextService;

class StoreShopRequest extends FormRequest
{
    public function authorize(): bool
    {
        $business = app(BusinessContextService::class)->resolve($this);

        return $this->user() !== null && $business && $this->user()->can('create', [\Modules\Business\Models\Shop::class, $business]);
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
            'name' => ['required', 'string', 'max:255'],
            'name_bn' => ['nullable', 'string', 'max:255'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('shops', 'code')->where('business_id', $business?->id),
            ],
            'type' => ['required', Rule::enum(ShopType::class)],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.PhoneNormalizer::validationRegex()],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:1000'],
            'division' => ['nullable', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'upazila' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'is_primary' => ['sometimes', 'boolean'],
            'status' => ['sometimes', Rule::in([ShopStatus::Active->value, ShopStatus::Inactive->value])],
            'opened_at' => ['nullable', 'date'],
        ];
    }
}
