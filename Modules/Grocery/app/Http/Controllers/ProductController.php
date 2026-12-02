<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Actions\Product\CreateProductAction;
use Modules\Grocery\Actions\Product\UpdateProductAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductType;
use Modules\Grocery\Http\Requests\Product\StoreProductRequest;
use Modules\Grocery\Http\Requests\Product\UpdateProductRequest;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\TaxProfile;
use Modules\Grocery\Models\Unit;

class ProductController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $categoryId = (string) $request->query('category_id', '');
        $subcategoryId = (string) $request->query('subcategory_id', '');
        $brandId = (string) $request->query('brand_id', '');
        $productType = (string) $request->query('product_type', '');
        $status = (string) $request->query('status', '');

        $query = Product::query()
            ->forBusiness($businessId)
            ->with(['category', 'subcategory', 'brand', 'baseUnit'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhereHas('category', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('brand', fn ($b) => $b->where('name', 'like', "%{$search}%"));
            });
        }

        if ($categoryId !== '' && $categoryId !== 'all') {
            $query->where('category_id', (int) $categoryId);
        }

        if ($subcategoryId !== '' && $subcategoryId !== 'all') {
            $query->where('subcategory_id', (int) $subcategoryId);
        }

        if ($brandId !== '' && $brandId !== 'all') {
            $query->where('brand_id', (int) $brandId);
        }

        if ($productType !== '' && $productType !== 'all') {
            $query->where('product_type', $productType);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } else {
            $query->where('status', '!=', CategoryStatus::Archived->value);
        }

        $products = $query->paginate(20)->withQueryString();

        $all = Product::query()->forBusiness($businessId);
        $stats = [
            'total' => (clone $all)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'active' => (clone $all)->where('status', CategoryStatus::Active->value)->count(),
            'loose' => (clone $all)->where('product_type', ProductType::Loose->value)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'packaged' => (clone $all)->where('product_type', ProductType::Packaged->value)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'archived' => (clone $all)->where('status', CategoryStatus::Archived->value)->count(),
        ];

        return Inertia::render('Grocery::Products/Index', [
            'products' => $products,
            'stats' => $stats,
            'categories' => Category::query()->forBusiness($businessId)->whereNull('parent_id')->active()->orderBy('name')->get(['id', 'name', 'name_bn']),
            'subcategories' => Category::query()->forBusiness($businessId)->whereNotNull('parent_id')->active()->orderBy('name')->get(['id', 'parent_id', 'name', 'name_bn']),
            'brands' => Brand::query()->forBusiness($businessId)->active()->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId ?: 'all',
                'subcategory_id' => $subcategoryId ?: 'all',
                'brand_id' => $brandId ?: 'all',
                'product_type' => $productType ?: 'all',
                'status' => $status ?: 'all',
            ],
            'can' => [
                'create' => Gate::allows('create', Product::class),
                'update' => Gate::allows('create', Product::class),
                'delete' => Gate::allows('create', Product::class),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Products/Create', [
            'categories' => Category::query()->forBusiness($businessId)->whereNull('parent_id')->active()->orderBy('name')->get(['id', 'name', 'name_bn']),
            'subcategories' => Category::query()->forBusiness($businessId)->whereNotNull('parent_id')->active()->orderBy('name')->get(['id', 'parent_id', 'name', 'name_bn']),
            'brands' => Brand::query()->forBusiness($businessId)->active()->orderBy('name')->get(['id', 'name']),
            'units' => Unit::query()->forBusiness($businessId)->active()->orderBy('sort_order')->orderBy('name')->get(['id', 'name', 'short_name', 'unit_type', 'allow_decimal', 'decimal_precision']),
            'taxProfiles' => TaxProfile::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'code', 'name', 'classification', 'price_inclusion_mode']),
            'productTypes' => ProductType::options(),
        ]);
    }

    public function store(StoreProductRequest $request, CreateProductAction $action): RedirectResponse
    {
        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validated();

        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store("grocery/businesses/{$businessId}/products", 'public');
        }

        $product = $action->execute($businessId, $data, $request->user()?->id);

        return redirect()
            ->route('grocery.products.index')
            ->with('success', "Product \"{$product->name}\" created successfully.");
    }

    public function show(Request $request, Product $product): Response
    {
        Gate::authorize('view', $product);

        $product->load(['category', 'subcategory', 'brand', 'baseUnit', 'netContentUnit', 'taxProfile', 'productUnits.unit', 'creator', 'updater']);

        return Inertia::render('Grocery::Products/Show', [
            'product' => $product,
            'can' => [
                'update' => Gate::allows('update', $product),
            ],
        ]);
    }

    public function edit(Request $request, Product $product): Response
    {
        Gate::authorize('update', $product);

        $businessId = $this->businessContext->resolve($request)->id;
        $product->load(['productUnits.unit']);

        return Inertia::render('Grocery::Products/Edit', [
            'product' => $product,
            'categories' => Category::query()->forBusiness($businessId)->whereNull('parent_id')->active()->orderBy('name')->get(['id', 'name', 'name_bn']),
            'subcategories' => Category::query()->forBusiness($businessId)->whereNotNull('parent_id')->active()->orderBy('name')->get(['id', 'parent_id', 'name', 'name_bn']),
            'brands' => Brand::query()->forBusiness($businessId)->active()->orderBy('name')->get(['id', 'name']),
            'units' => Unit::query()->forBusiness($businessId)->active()->orderBy('sort_order')->orderBy('name')->get(['id', 'name', 'short_name', 'unit_type', 'allow_decimal', 'decimal_precision']),
            'taxProfiles' => TaxProfile::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'code', 'name', 'classification', 'price_inclusion_mode']),
            'productTypes' => ProductType::options(),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product, UpdateProductAction $action): RedirectResponse
    {
        $data = $request->validated();

        if ($request->boolean('remove_image') && $product->image) {
            Storage::disk('public')->delete($product->image);
            $data['image'] = null;
        }

        if ($request->hasFile('image')) {
            if ($product->image) {
                Storage::disk('public')->delete($product->image);
            }
            $data['image'] = $request->file('image')->store("grocery/businesses/{$product->business_id}/products", 'public');
        }

        $action->execute($product, $data, $request->user()?->id);

        return redirect()
            ->route('grocery.products.index')
            ->with('success', "Product \"{$product->name}\" updated successfully.");
    }

    public function updateStatus(Request $request, Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $product->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Product \"{$product->name}\" status updated.");
    }

    public function archive(Request $request, Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $product->update([
            'status' => CategoryStatus::Archived->value,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Product \"{$product->name}\" archived.");
    }

    public function restore(Request $request, Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $product->update([
            'status' => CategoryStatus::Active->value,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Product \"{$product->name}\" restored.");
    }
}
