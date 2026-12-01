<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\VariantGenerationService;

class ProductVariantController extends Controller
{
    public function __construct(
        protected VariantGenerationService $variantService
    ) {}

    public function store(Request $request, Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'base_unit_id' => ['required', 'integer'],
            'net_content_quantity' => ['nullable', 'numeric', 'gt:0'],
            'net_content_unit_id' => ['nullable', 'integer'],
            'attribute_values' => ['nullable', 'array'],
        ]);

        $this->variantService->createVariant($product, $data, $request->user()?->id);

        return back()->with('success', "Variant \"{$data['name']}\" created.");
    }

    public function updateStatus(Request $request, ProductVariant $variant): RedirectResponse
    {
        Gate::authorize('update', $variant);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $variant->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Variant status updated.');
    }

    public function archive(Request $request, ProductVariant $variant): RedirectResponse
    {
        Gate::authorize('update', $variant);

        $variant->update([
            'status' => CategoryStatus::Archived->value,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Variant archived.');
    }
}
