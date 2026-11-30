<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Business;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Http\Requests\StoreSubcategoryRequest;
use Modules\Grocery\Http\Requests\UpdateSubcategoryRequest;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Services\BangladeshSubcategoryTemplates;

class SubcategoryController extends Controller
{
    use AuthorizesRequests;

    public function index(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('viewAny', [Category::class, $business]);

        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status', '');
        $parentId = $request->query('parent_id', '');

        $query = Category::forBusiness($business)
            ->subcategories()
            ->with('parent')
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($parentId !== '') {
            $query->where('parent_id', (int) $parentId);
        }

        $subcategories = $query->paginate(24)->withQueryString()->through(fn (Category $c) => [
            'id' => $c->id,
            'parent_id' => $c->parent_id,
            'parent_name' => $c->parent?->name,
            'parent_status' => $c->parent?->status->value,
            'name' => $c->name,
            'name_bn' => $c->name_bn,
            'code' => $c->code,
            'slug' => $c->slug,
            'icon' => $c->icon ?? 'Package',
            'color' => $c->color ?? 'emerald',
            'sort_order' => $c->sort_order,
            'status' => $c->status->value,
            'is_effectively_active' => $c->isEffectivelyActive(),
        ]);

        $rootCategories = Category::forBusiness($business)
            ->root()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'icon', 'color', 'status']);

        return Inertia::render('Grocery::Subcategories/Index', [
            'subcategories' => $subcategories,
            'rootCategories' => $rootCategories,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'parent_id' => $parentId,
            ],
            'stats' => [
                'total' => Category::forBusiness($business)->subcategories()->count(),
                'active' => Category::forBusiness($business)->subcategories()->where('status', CategoryStatus::Active->value)->count(),
                'inactive' => Category::forBusiness($business)->subcategories()->where('status', CategoryStatus::Inactive->value)->count(),
                'parents' => Category::forBusiness($business)->root()->count(),
            ],
            'canCreate' => $request->user()->can('create', [Category::class, $business]),
        ]);
    }

    public function create(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Category::class, $business]);

        $parents = Category::forBusiness($business)
            ->root()
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn']);

        return Inertia::render('Grocery::Subcategories/Create', [
            'parents' => $parents,
            'defaultParentId' => $request->query('parent_id', ''),
        ]);
    }

    public function store(StoreSubcategoryRequest $request, BusinessContextService $businessContext, CreateCategoryAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $data = $request->safe()->except(['image']);

        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store("businesses/{$business->id}/grocery/categories", 'public');
        }

        $subcategory = $action->execute($request->user(), $business, $data);

        return redirect()->route('grocery.subcategories.show', $subcategory)->with('success', 'Subcategory created successfully.');
    }

    public function show(Request $request, BusinessContextService $businessContext, Category $subcategory): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureValidSubcategory($business, $subcategory);
        $this->authorize('view', $subcategory);

        return Inertia::render('Grocery::Subcategories/Show', [
            'subcategory' => [
                'id' => $subcategory->id,
                'parent_id' => $subcategory->parent_id,
                'parent_name' => $subcategory->parent?->name,
                'parent_status' => $subcategory->parent?->status->value,
                'name' => $subcategory->name,
                'name_bn' => $subcategory->name_bn,
                'code' => $subcategory->code,
                'slug' => $subcategory->slug,
                'description' => $subcategory->description,
                'icon' => $subcategory->icon ?? 'Package',
                'color' => $subcategory->color ?? 'emerald',
                'sort_order' => $subcategory->sort_order,
                'status' => $subcategory->status->value,
                'is_effectively_active' => $subcategory->isEffectivelyActive(),
                'can_edit' => $request->user()->can('update', $subcategory),
            ],
        ]);
    }

    public function edit(Request $request, BusinessContextService $businessContext, Category $subcategory): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureValidSubcategory($business, $subcategory);
        $this->authorize('update', $subcategory);

        $parents = Category::forBusiness($business)
            ->root()
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn']);

        return Inertia::render('Grocery::Subcategories/Edit', [
            'subcategory' => [
                'id' => $subcategory->id,
                'parent_id' => $subcategory->parent_id,
                'name' => $subcategory->name,
                'name_bn' => $subcategory->name_bn,
                'code' => $subcategory->code,
                'description' => $subcategory->description,
                'icon' => $subcategory->icon ?? 'Package',
                'color' => $subcategory->color ?? 'emerald',
                'sort_order' => $subcategory->sort_order,
            ],
            'parents' => $parents,
        ]);
    }

    public function update(UpdateSubcategoryRequest $request, BusinessContextService $businessContext, Category $subcategory): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureValidSubcategory($business, $subcategory);

        $data = $request->safe()->except(['image']);
        $newParentId = (int) $data['parent_id'];

        if ($newParentId === $subcategory->id) {
            throw ValidationException::withMessages(['parent_id' => 'A category cannot be its own parent.']);
        }

        $parent = Category::forBusiness($business)->where('id', $newParentId)->first();
        if (! $parent || ! $parent->isRoot() || ! $parent->isActive()) {
            throw ValidationException::withMessages([
                'parent_id' => 'The selected parent category must be an active root category belonging to this business.',
            ]);
        }

        if ($request->hasFile('image')) {
            if ($subcategory->image) {
                Storage::disk('public')->delete($subcategory->image);
            }
            $data['image'] = $request->file('image')->store("businesses/{$business->id}/grocery/categories", 'public');
        }

        $subcategory->parent_id = $parent->id;
        $subcategory->updated_by = $request->user()->id;
        $subcategory->update($data);

        return redirect()->route('grocery.subcategories.show', $subcategory)->with('success', 'Subcategory updated successfully.');
    }

    public function updateStatus(Request $request, BusinessContextService $businessContext, Category $subcategory): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureValidSubcategory($business, $subcategory);
        $this->authorize('updateStatus', $subcategory);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(CategoryStatus::class)],
        ]);

        $newStatus = CategoryStatus::from($validated['status']);

        if ($newStatus === CategoryStatus::Active && $subcategory->parent && ! $subcategory->parent->isActive()) {
            throw ValidationException::withMessages([
                'status' => 'Cannot activate a subcategory while its parent category is inactive or archived.',
            ]);
        }

        $subcategory->updated_by = $request->user()->id;
        $subcategory->update(['status' => $newStatus]);

        return back()->with('success', 'Subcategory status updated.');
    }

    public function importTemplates(Request $request, BusinessContextService $businessContext, CreateCategoryAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Category::class, $business]);

        $result = BangladeshSubcategoryTemplates::importForBusiness($request->user(), $business, $action);

        return back()->with('success', "Imported {$result['created']} subcategories ({$result['existing']} already existed).");
    }

    private function ensureValidSubcategory(Business $business, Category $subcategory): void
    {
        if ($subcategory->business_id !== $business->id || $subcategory->isRoot()) {
            abort(403, 'Subcategory does not belong to the active business.');
        }
    }
}
