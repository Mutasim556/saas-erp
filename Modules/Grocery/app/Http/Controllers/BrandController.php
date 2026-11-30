<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Business;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Actions\CreateBrandAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Http\Requests\StoreBrandRequest;
use Modules\Grocery\Http\Requests\UpdateBrandRequest;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Services\BangladeshBrandTemplates;

class BrandController extends Controller
{
    use AuthorizesRequests;

    public function index(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('viewAny', [Brand::class, $business]);

        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status', '');

        $query = Brand::forBusiness($business)->orderBy('sort_order')->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('manufacturer', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        $brands = $query->paginate(12)->withQueryString()->through(fn (Brand $b) => [
            'id' => $b->id,
            'name' => $b->name,
            'name_bn' => $b->name_bn,
            'code' => $b->code,
            'slug' => $b->slug,
            'manufacturer' => $b->manufacturer,
            'country_code' => $b->country_code,
            'website' => $b->website,
            'logo_url' => $b->logo ? Storage::disk('public')->url($b->logo) : null,
            'color' => $b->color ?? 'emerald',
            'sort_order' => $b->sort_order,
            'status' => $b->status->value,
        ]);

        return Inertia::render('Grocery::Brands/Index', [
            'brands' => $brands,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'stats' => [
                'total' => Brand::forBusiness($business)->count(),
                'active' => Brand::forBusiness($business)->where('status', CategoryStatus::Active->value)->count(),
                'inactive' => Brand::forBusiness($business)->where('status', CategoryStatus::Inactive->value)->count(),
                'archived' => Brand::forBusiness($business)->where('status', CategoryStatus::Archived->value)->count(),
            ],
            'canCreate' => $request->user()->can('create', [Brand::class, $business]),
        ]);
    }

    public function create(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Brand::class, $business]);

        return Inertia::render('Grocery::Brands/Create');
    }

    public function store(StoreBrandRequest $request, BusinessContextService $businessContext, CreateBrandAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $data = $request->safe()->except(['logo']);

        if ($request->hasFile('logo')) {
            $data['logo'] = $request->file('logo')->store("businesses/{$business->id}/grocery/brands", 'public');
        }

        $brand = $action->execute($request->user(), $business, $data);

        return redirect()->route('grocery.brands.show', $brand)->with('success', 'Brand created successfully.');
    }

    public function show(Request $request, BusinessContextService $businessContext, Brand $brand): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $brand);
        $this->authorize('view', $brand);

        return Inertia::render('Grocery::Brands/Show', [
            'brand' => [
                'id' => $brand->id,
                'name' => $brand->name,
                'name_bn' => $brand->name_bn,
                'code' => $brand->code,
                'slug' => $brand->slug,
                'manufacturer' => $brand->manufacturer,
                'country_code' => $brand->country_code,
                'website' => $brand->website,
                'logo_url' => $brand->logo ? Storage::disk('public')->url($brand->logo) : null,
                'color' => $brand->color ?? 'emerald',
                'description' => $brand->description,
                'sort_order' => $brand->sort_order,
                'status' => $brand->status->value,
                'can_edit' => $request->user()->can('update', $brand),
            ],
        ]);
    }

    public function edit(Request $request, BusinessContextService $businessContext, Brand $brand): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $brand);
        $this->authorize('update', $brand);

        return Inertia::render('Grocery::Brands/Edit', [
            'brand' => [
                'id' => $brand->id,
                'name' => $brand->name,
                'name_bn' => $brand->name_bn,
                'code' => $brand->code,
                'manufacturer' => $brand->manufacturer,
                'country_code' => $brand->country_code,
                'website' => $brand->website,
                'color' => $brand->color ?? 'emerald',
                'description' => $brand->description,
                'sort_order' => $brand->sort_order,
            ],
        ]);
    }

    public function update(UpdateBrandRequest $request, BusinessContextService $businessContext, Brand $brand): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $brand);

        $data = $request->safe()->except(['logo']);

        if ($request->hasFile('logo')) {
            if ($brand->logo) {
                Storage::disk('public')->delete($brand->logo);
            }
            $data['logo'] = $request->file('logo')->store("businesses/{$business->id}/grocery/brands", 'public');
        }

        $brand->updated_by = $request->user()->id;
        $brand->update($data);

        return redirect()->route('grocery.brands.show', $brand)->with('success', 'Brand updated successfully.');
    }

    public function updateStatus(Request $request, BusinessContextService $businessContext, Brand $brand): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $brand);
        $this->authorize('updateStatus', $brand);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(CategoryStatus::class)],
        ]);

        $brand->updated_by = $request->user()->id;
        $brand->update(['status' => CategoryStatus::from($validated['status'])]);

        return back()->with('success', 'Brand status updated.');
    }

    public function importTemplate(Request $request, BusinessContextService $businessContext, CreateBrandAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Brand::class, $business]);

        $result = BangladeshBrandTemplates::importForBusiness($request->user(), $business, $action);

        return back()->with('success', "Imported {$result['created']} brands ({$result['existing']} already existed).");
    }

    private function ensureSameBusiness(Business $business, Brand $brand): void
    {
        if ($brand->business_id !== $business->id) {
            abort(403, 'Brand does not belong to the active business.');
        }
    }
}
