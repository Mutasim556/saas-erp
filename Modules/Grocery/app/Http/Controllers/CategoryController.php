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
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Http\Requests\StoreCategoryRequest;
use Modules\Grocery\Http\Requests\UpdateCategoryRequest;
use Modules\Grocery\Models\Category;

class CategoryController extends Controller
{
    use AuthorizesRequests;

    private const BANGLADESH_TEMPLATES = [
        ['name' => 'Rice and Grains', 'name_bn' => 'চাল ও শস্য', 'icon' => 'Wheat', 'color' => 'amber'],
        ['name' => 'Flour and Atta', 'name_bn' => 'আটা ও ময়দা', 'icon' => 'Package', 'color' => 'orange'],
        ['name' => 'Pulses and Lentils', 'name_bn' => 'ডাল', 'icon' => 'Bean', 'color' => 'amber'],
        ['name' => 'Cooking Oil', 'name_bn' => 'ভোজ্য তেল', 'icon' => 'Droplet', 'color' => 'amber'],
        ['name' => 'Spices', 'name_bn' => 'মসলা', 'icon' => 'Sparkles', 'color' => 'red'],
        ['name' => 'Sugar and Salt', 'name_bn' => 'চিনি ও লবণ', 'icon' => 'Package', 'color' => 'cyan'],
        ['name' => 'Dairy Products', 'name_bn' => 'দুগ্ধজাত পণ্য', 'icon' => 'Milk', 'color' => 'blue'],
        ['name' => 'Eggs', 'name_bn' => 'ডিম', 'icon' => 'Package', 'color' => 'amber'],
        ['name' => 'Snacks and Biscuits', 'name_bn' => 'বিস্কুট ও নাস্তা', 'icon' => 'Cookie', 'color' => 'orange'],
        ['name' => 'Beverages', 'name_bn' => 'পানীয়', 'icon' => 'CupSoda', 'color' => 'cyan'],
        ['name' => 'Tea and Coffee', 'name_bn' => 'চা ও কফি', 'icon' => 'CupSoda', 'color' => 'emerald'],
        ['name' => 'Fruits and Vegetables', 'name_bn' => 'ফল ও সবজি', 'icon' => 'Apple', 'color' => 'emerald'],
        ['name' => 'Frozen Foods', 'name_bn' => 'হিমায়িত খাবার', 'icon' => 'Fish', 'color' => 'blue'],
        ['name' => 'Baby Care', 'name_bn' => 'শিশু পরিচর্যা', 'icon' => 'Sparkles', 'color' => 'pink'],
        ['name' => 'Personal Care', 'name_bn' => 'ব্যক্তিগত পরিচর্যা', 'icon' => 'Sparkles', 'color' => 'violet'],
        ['name' => 'Household Products', 'name_bn' => 'গৃহস্থালি পণ্য', 'icon' => 'House', 'color' => 'indigo'],
        ['name' => 'Cleaning Products', 'name_bn' => 'পরিষ্কারক সামগ্রী', 'icon' => 'Droplet', 'color' => 'cyan'],
        ['name' => 'Other', 'name_bn' => 'অন্যান্য', 'icon' => 'ShoppingBasket', 'color' => 'indigo'],
    ];

    public function index(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('viewAny', [Category::class, $business]);

        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status', '');

        $query = Category::forBusiness($business)->root()->withCount('children')->orderBy('sort_order')->orderBy('name');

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

        $categories = $query->paginate(12)->withQueryString()->through(fn (Category $c) => [
            'id' => $c->id,
            'name' => $c->name,
            'name_bn' => $c->name_bn,
            'code' => $c->code,
            'slug' => $c->slug,
            'description' => $c->description,
            'children_count' => $c->children_count ?? 0,
            'icon' => $c->icon ?? 'Package',
            'color' => $c->color ?? 'emerald',
            'image_url' => $c->image ? Storage::disk('public')->url($c->image) : null,
            'sort_order' => $c->sort_order,
            'status' => $c->status->value,
        ]);

        return Inertia::render('Grocery::Categories/Index', [
            'categories' => $categories,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'stats' => [
                'total' => Category::forBusiness($business)->root()->count(),
                'active' => Category::forBusiness($business)->root()->where('status', CategoryStatus::Active->value)->count(),
                'inactive' => Category::forBusiness($business)->root()->where('status', CategoryStatus::Inactive->value)->count(),
                'archived' => Category::forBusiness($business)->root()->where('status', CategoryStatus::Archived->value)->count(),
            ],
            'canCreate' => $request->user()->can('create', [Category::class, $business]),
        ]);
    }

    public function create(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Category::class, $business]);

        return Inertia::render('Grocery::Categories/Create');
    }

    public function store(StoreCategoryRequest $request, BusinessContextService $businessContext, CreateCategoryAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $data = $request->safe()->except(['image']);

        if ($request->hasFile('image')) {
            $data['image'] = $request->file('image')->store("businesses/{$business->id}/grocery/categories", 'public');
        }

        $category = $action->execute($request->user(), $business, $data);

        return redirect()->route('grocery.categories.show', $category)->with('success', 'Category created successfully.');
    }

    public function show(Request $request, BusinessContextService $businessContext, Category $category): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $category);
        $this->authorize('view', $category);

        return Inertia::render('Grocery::Categories/Show', [
            'category' => [
                'id' => $category->id,
                'name' => $category->name,
                'name_bn' => $category->name_bn,
                'code' => $category->code,
                'slug' => $category->slug,
                'description' => $category->description,
                'icon' => $category->icon ?? 'Package',
                'color' => $category->color ?? 'emerald',
                'image_url' => $category->image ? Storage::disk('public')->url($category->image) : null,
                'sort_order' => $category->sort_order,
                'status' => $category->status->value,
                'created_at' => $category->created_at?->toDateTimeString(),
                'updated_at' => $category->updated_at?->toDateTimeString(),
                'can_edit' => $request->user()->can('update', $category),
            ],
        ]);
    }

    public function edit(Request $request, BusinessContextService $businessContext, Category $category): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $category);
        $this->authorize('update', $category);

        return Inertia::render('Grocery::Categories/Edit', [
            'category' => [
                'id' => $category->id,
                'name' => $category->name,
                'name_bn' => $category->name_bn,
                'code' => $category->code,
                'description' => $category->description,
                'icon' => $category->icon ?? 'Package',
                'color' => $category->color ?? 'emerald',
                'image_url' => $category->image ? Storage::disk('public')->url($category->image) : null,
                'sort_order' => $category->sort_order,
            ],
        ]);
    }

    public function update(UpdateCategoryRequest $request, BusinessContextService $businessContext, Category $category): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $category);

        $data = $request->safe()->except(['image']);

        if ($request->hasFile('image')) {
            if ($category->image) {
                Storage::disk('public')->delete($category->image);
            }
            $data['image'] = $request->file('image')->store("businesses/{$business->id}/grocery/categories", 'public');
        }

        $category->updated_by = $request->user()->id;
        $category->update($data);

        return redirect()->route('grocery.categories.show', $category)->with('success', 'Category updated successfully.');
    }

    public function updateStatus(Request $request, BusinessContextService $businessContext, Category $category): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $category);
        $this->authorize('updateStatus', $category);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(CategoryStatus::class)],
        ]);

        $category->updated_by = $request->user()->id;
        $category->update(['status' => CategoryStatus::from($validated['status'])]);

        return back()->with('success', 'Category status updated.');
    }

    public function importTemplates(Request $request, BusinessContextService $businessContext, CreateCategoryAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Category::class, $business]);

        $imported = 0;
        foreach (self::BANGLADESH_TEMPLATES as $index => $tpl) {
            if (! Category::forBusiness($business)->where('name', $tpl['name'])->exists()) {
                $action->execute($request->user(), $business, [
                    ...$tpl,
                    'sort_order' => $index + 1,
                ]);
                $imported++;
            }
        }

        return back()->with('success', $imported > 0 ? "Imported {$imported} grocery categories." : 'All template categories already exist.');
    }

    private function ensureSameBusiness(Business $business, Category $category): void
    {
        if ($category->business_id !== $business->id) {
            abort(403, 'Category does not belong to the active business.');
        }
    }
}
