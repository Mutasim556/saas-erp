<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\ProductAttribute;
use Modules\Grocery\Models\ProductAttributeValue;

class ProductAttributeController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', ProductAttribute::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', '');

        $query = ProductAttribute::query()
            ->forBusiness($businessId)
            ->with('values')
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } else {
            $query->where('status', '!=', CategoryStatus::Archived->value);
        }

        $attributes = $query->paginate(12)->withQueryString();

        $all = ProductAttribute::query()->forBusiness($businessId);
        $stats = [
            'total' => (clone $all)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'active' => (clone $all)->where('status', CategoryStatus::Active->value)->count(),
            'archived' => (clone $all)->where('status', CategoryStatus::Archived->value)->count(),
            'values' => ProductAttributeValue::query()->where('business_id', $businessId)->count(),
        ];

        return Inertia::render('Grocery::Attributes/Index', [
            'attributes' => $attributes,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
            ],
            'can' => [
                'create' => Gate::allows('create', ProductAttribute::class),
                'update' => Gate::allows('create', ProductAttribute::class),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', ProductAttribute::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
        ]);

        $seq = ProductAttribute::withTrashed()->where('business_id', $businessId)->count() + 1;
        $code = 'ATTR-'.str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
        $slug = Str::slug($data['name']) ?: 'attr-'.$seq;

        ProductAttribute::create([
            'business_id' => $businessId,
            'name' => trim($data['name']),
            'name_bn' => $data['name_bn'] ?? null,
            'code' => $code,
            'slug' => $slug,
            'status' => CategoryStatus::Active->value,
            'created_by' => $request->user()?->id,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Attribute \"{$data['name']}\" created.");
    }

    public function updateStatus(Request $request, ProductAttribute $attribute): RedirectResponse
    {
        Gate::authorize('update', $attribute);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $attribute->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Attribute status updated.');
    }

    public function storeValue(Request $request, ProductAttribute $attribute): RedirectResponse
    {
        Gate::authorize('update', $attribute);

        $data = $request->validate([
            'value' => ['required', 'string', 'max:120'],
            'value_bn' => ['nullable', 'string', 'max:120'],
        ]);

        $normalized = strtolower(preg_replace('/\s+/', '', trim($data['value'])));

        $exists = $attribute->values()->where('normalized_value', $normalized)->exists();
        if ($exists) {
            return back()->withErrors(['value' => 'This value already exists for this attribute.']);
        }

        $attribute->values()->create([
            'business_id' => $attribute->business_id,
            'value' => trim($data['value']),
            'value_bn' => $data['value_bn'] ?? null,
            'normalized_value' => $normalized,
            'status' => CategoryStatus::Active->value,
            'created_by' => $request->user()?->id,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Value \"{$data['value']}\" added.");
    }
}
