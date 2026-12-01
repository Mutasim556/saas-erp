<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierType;
use Modules\Grocery\Services\SupplierService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupplierController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected SupplierService $supplierService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');

        $query = Supplier::query()
            ->where('business_id', $businessId)
            ->with(['supplierType:id,name'])
            ->withCount('products')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('supplier_code', 'like', "%{$search}%")
                    ->orWhere('primary_phone', 'like', "%{$search}%");
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $suppliers = $query->paginate(20)->withQueryString();

        $all = Supplier::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'active' => (clone $all)->where('status', 'active')->count(),
            'preferred' => (clone $all)->where('is_preferred', true)->count(),
            'credit' => (clone $all)->whereIn('payment_terms_type', ['credit', 'cash_and_credit'])->count(),
        ];

        return Inertia::render('Grocery::Suppliers/Index', [
            'suppliers' => $suppliers,
            'stats' => $stats,
            'filters' => ['search' => $search, 'status' => $status ?: 'all'],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Suppliers/Create', [
            'supplierTypes' => SupplierType::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'code']),
            'nextCode' => $this->supplierService->generateSupplierCode($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'supplier_type_id' => ['nullable', 'integer'],
            'legal_business_name' => ['nullable', 'string', 'max:200'],
            'primary_phone' => ['nullable', 'string', 'max:40'],
            'alternative_phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:150'],
            'website' => ['nullable', 'string', 'max:255'],
            'trade_license_number' => ['nullable', 'string', 'max:100'],
            'bin_number' => ['nullable', 'string', 'max:100'],
            'tin_number' => ['nullable', 'string', 'max:100'],
            'payment_terms_type' => ['required', 'in:cash,credit,cash_and_credit,advance,negotiated'],
            'credit_period_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'credit_limit' => ['nullable', 'numeric', 'gte:0'],
            'default_lead_time_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'is_preferred' => ['boolean'],
            'status' => ['nullable', 'in:active,inactive,archived'],
            'primary_contact_name' => ['nullable', 'string', 'max:150'],
            'address_line' => ['nullable', 'string', 'max:500'],
            'district' => ['nullable', 'string', 'max:100'],
            'area' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $supplier = $this->supplierService->createSupplier($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.suppliers.show', $supplier->id)
            ->with('success', "Supplier {$supplier->supplier_code} registered.");
    }

    public function show(Request $request, Supplier $supplier): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $supplier->business_id === $businessId, 404);

        $supplier->load([
            'supplierType:id,name',
            'contacts',
            'addresses',
            'products.variant.product:id,name,code',
            'products.variant.baseUnit:id,short_name',
            'returnPolicy',
        ]);

        return Inertia::render('Grocery::Suppliers/Show', [
            'supplier' => $supplier,
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with('product:id,name')
                ->orderBy('sku')
                ->get(['id', 'product_id', 'name', 'sku']),
        ]);
    }

    public function edit(Request $request, Supplier $supplier): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $supplier->business_id === $businessId, 404);

        $supplier->load(['contacts', 'addresses', 'supplierType:id,name']);

        return Inertia::render('Grocery::Suppliers/Edit', [
            'supplier' => $supplier,
            'supplierTypes' => SupplierType::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'code']),
        ]);
    }

    public function update(Request $request, Supplier $supplier): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $supplier->business_id === $businessId, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'supplier_type_id' => ['nullable', 'integer'],
            'legal_business_name' => ['nullable', 'string', 'max:200'],
            'primary_phone' => ['nullable', 'string', 'max:40'],
            'alternative_phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:150'],
            'website' => ['nullable', 'string', 'max:255'],
            'trade_license_number' => ['nullable', 'string', 'max:100'],
            'bin_number' => ['nullable', 'string', 'max:100'],
            'tin_number' => ['nullable', 'string', 'max:100'],
            'payment_terms_type' => ['required', 'in:cash,credit,cash_and_credit,advance,negotiated'],
            'credit_period_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'credit_limit' => ['nullable', 'numeric', 'gte:0'],
            'default_lead_time_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'is_preferred' => ['boolean'],
            'status' => ['required', 'in:active,inactive,archived'],
            'primary_contact_name' => ['nullable', 'string', 'max:150'],
            'address_line' => ['nullable', 'string', 'max:500'],
            'district' => ['nullable', 'string', 'max:100'],
            'area' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $this->supplierService->updateSupplier($supplier, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.suppliers.show', $supplier->id)
            ->with('success', "Supplier {$supplier->supplier_code} updated.");
    }

    public function mapProduct(Request $request, Supplier $supplier): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $supplier->business_id === $businessId, 404);

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'supplier_product_code' => ['nullable', 'string', 'max:100'],
            'minimum_order_quantity' => ['nullable', 'numeric', 'gt:0'],
            'lead_time_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'is_preferred' => ['boolean'],
        ]);

        $this->supplierService->mapProduct($supplier, $validated);

        return redirect()
            ->route('grocery.suppliers.show', $supplier->id)
            ->with('success', 'Product mapped to supplier.');
    }

    public function updateReturnPolicy(Request $request, Supplier $supplier): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $supplier->business_id === $businessId, 404);

        $validated = $request->validate([
            'accepts_damaged' => ['boolean'],
            'accepts_defective' => ['boolean'],
            'accepts_expired' => ['boolean'],
            'accepts_near_expiry' => ['boolean'],
            'near_expiry_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'supports_replacement' => ['boolean'],
            'supports_refund' => ['boolean'],
            'supports_credit_note' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $supplier->returnPolicy()->updateOrCreate(
            ['business_id' => $businessId, 'supplier_id' => $supplier->id],
            $validated,
        );

        return redirect()
            ->route('grocery.suppliers.show', $supplier->id)
            ->with('success', 'Supplier return policy updated.');
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $suppliers = Supplier::query()->where('business_id', $businessId)->orderBy('supplier_code')->get();

        return response()->streamDownload(function () use ($suppliers) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, [
                'Supplier Code',
                'Name',
                'Bangla Name',
                'Phone',
                'Email',
                'Payment Terms',
                'Credit Days',
                'Credit Limit (BDT)',
                'Status',
            ]);

            foreach ($suppliers as $s) {
                fputcsv($handle, [
                    $s->supplier_code,
                    $s->name,
                    $s->name_bn ?? '',
                    $s->primary_phone ?? '',
                    $s->email ?? '',
                    $s->payment_terms_type,
                    $s->credit_period_days ?? '',
                    $s->credit_limit ?? '',
                    $s->status,
                ]);
            }

            fclose($handle);
        }, 'suppliers-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
