<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Http\Requests\StoreCustomerRequest;
use Modules\Grocery\Http\Requests\UpdateCustomerRequest;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAddress;
use Modules\Grocery\Models\CustomerContact;
use Modules\Grocery\Models\CustomerDocument;
use Modules\Grocery\Services\CustomerImportExportService;
use Modules\Grocery\Services\CustomerService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerService $customerService,
        protected CustomerImportExportService $importExportService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Customer::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $canViewPersonalData = Gate::allows('viewPersonalData', Customer::class);
        $canManage = Gate::allows('create', Customer::class);

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $identityType = (string) $request->query('identity_type', 'all');
        $preferredShopId = (string) $request->query('preferred_shop_id', 'all');
        $pricingPreference = (string) $request->query('pricing_preference', 'all');
        $sort = (string) $request->query('sort', 'newest');

        $query = Customer::query()
            ->where('business_id', $businessId)
            ->with(['preferredShop:id,name', 'registrationShop:id,name', 'customerGroup:id,name,color']);

        if ($search !== '') {
            $query->where(function ($q) use ($search, $canViewPersonalData) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('customer_code', 'like', "%{$search}%")
                    ->orWhere('legal_organization_name', 'like', "%{$search}%");

                if ($canViewPersonalData) {
                    $q->orWhere('primary_phone', 'like', "%{$search}%");
                }
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($identityType === 'walk_in') {
            $query->where('is_walk_in', true);
        } elseif ($identityType !== '' && $identityType !== 'all') {
            $query->where('identity_type', $identityType);
        }

        if ($preferredShopId !== '' && $preferredShopId !== 'all') {
            $query->where('preferred_shop_id', (int) $preferredShopId);
        }

        if ($pricingPreference !== '' && $pricingPreference !== 'all') {
            $query->where('pricing_preference', $pricingPreference);
        }

        match ($sort) {
            'name_asc' => $query->orderBy('name'),
            'name_desc' => $query->orderByDesc('name'),
            'code_asc' => $query->orderBy('customer_code'),
            default => $query->orderByDesc('is_walk_in')->latest('id'),
        };

        $customers = $query->paginate(20)->withQueryString();
        $customers->through(fn (Customer $customer) => $this->customerService->presentCustomer($customer, $canViewPersonalData));

        $all = Customer::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'active' => (clone $all)->where('status', 'active')->count(),
            'individual' => (clone $all)->where('identity_type', 'individual')->count(),
            'organization' => (clone $all)->where('identity_type', 'organization')->count(),
            'wholesale_pricing' => (clone $all)->where('pricing_preference', 'wholesale')->count(),
            'has_walk_in' => (clone $all)->where('is_walk_in', true)->exists(),
        ];

        $shops = Shop::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        return Inertia::render('Grocery::Customers/Index', [
            'customers' => $customers,
            'stats' => $stats,
            'shops' => $shops,
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'identity_type' => $identityType ?: 'all',
                'preferred_shop_id' => $preferredShopId ?: 'all',
                'pricing_preference' => $pricingPreference ?: 'all',
                'sort' => $sort ?: 'newest',
            ],
            'canManage' => $canManage,
            'canViewPersonalData' => $canViewPersonalData,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Customer::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Customers/Create', [
            'nextCode' => $this->customerService->previewNextCustomerCode($businessId),
            'hasWalkInCustomer' => Customer::query()->where('business_id', $businessId)->where('is_walk_in', true)->exists(),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'customerGroups' => \Modules\Grocery\Models\CustomerGroup::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('display_order')->get(['id', 'group_code', 'name', 'pricing_preference']),
        ]);
    }

    public function store(StoreCustomerRequest $request): RedirectResponse
    {
        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validated();

        $warnings = $this->customerService->findDuplicatePhoneWarnings($businessId, $validated['primary_phone'] ?? null);
        $customer = $this->customerService->createCustomer($businessId, $request->user()->id, $validated);

        if ($request->hasFile('image')) {
            $this->customerService->updateImage($customer, $request->user()->id, $request->file('image'));
        }

        $redirect = redirect()
            ->route('grocery.customers.show', $customer->id)
            ->with('success', "Customer {$customer->customer_code} registered.");

        if (! empty($warnings)) {
            $codes = collect($warnings)->pluck('customer_code')->implode(', ');
            $redirect->with('warning', "Duplicate phone notice: matches existing customer(s) {$codes}.");
        }

        return $redirect;
    }

    public function show(Request $request, Customer $customer): Response
    {
        Gate::authorize('view', $customer);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $canViewPersonalData = Gate::allows('viewPersonalData', Customer::class);
        $canManage = Gate::allows('update', $customer);

        $customer->load([
            'registrationShop:id,name',
            'preferredShop:id,name',
            'contacts' => fn ($q) => $q->orderByDesc('is_primary')->orderBy('id'),
            'addresses' => fn ($q) => $q->orderByDesc('is_primary')->orderBy('id'),
            'documents.uploader:id,name',
            'auditLogs.actor:id,name',
        ]);

        return Inertia::render('Grocery::Customers/Show', [
            'customer' => $this->customerService->presentCustomer($customer, $canViewPersonalData),
            'contacts' => $canViewPersonalData ? $customer->contacts : [],
            'addresses' => $canViewPersonalData ? $customer->addresses : [],
            'documents' => $canViewPersonalData ? $customer->documents : [],
            'auditLogs' => $canViewPersonalData ? $customer->auditLogs : [],
            'canManage' => $canManage,
            'canViewPersonalData' => $canViewPersonalData,
        ]);
    }

    public function edit(Request $request, Customer $customer): Response
    {
        Gate::authorize('update', $customer);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $hasOtherWalkIn = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', true)
            ->where('id', '!=', $customer->id)
            ->exists();

        return Inertia::render('Grocery::Customers/Edit', [
            'customer' => $this->customerService->presentCustomer($customer, true),
            'hasOtherWalkIn' => $hasOtherWalkIn,
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'customerGroups' => \Modules\Grocery\Models\CustomerGroup::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('display_order')->get(['id', 'group_code', 'name', 'pricing_preference']),
        ]);
    }

    public function update(UpdateCustomerRequest $request, Customer $customer): RedirectResponse
    {
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validated();
        $warnings = $this->customerService->findDuplicatePhoneWarnings(
            $businessId,
            $validated['primary_phone'] ?? null,
            $customer->id,
        );

        $this->customerService->updateCustomer($customer, $request->user()->id, $validated);

        if ($request->hasFile('image')) {
            $this->customerService->updateImage($customer, $request->user()->id, $request->file('image'));
        }

        $redirect = redirect()
            ->route('grocery.customers.show', $customer->id)
            ->with('success', "Customer {$customer->customer_code} updated.");

        if (! empty($warnings)) {
            $codes = collect($warnings)->pluck('customer_code')->implode(', ');
            $redirect->with('warning', "Duplicate phone notice: matches existing customer(s) {$codes}.");
        }

        return $redirect;
    }

    public function updateStatus(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('update', $customer);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'status' => ['required', 'in:active,inactive,archived'],
        ]);

        $this->customerService->updateStatus($customer, $request->user()->id, $validated['status']);

        return redirect()
            ->back()
            ->with('success', "Customer {$customer->customer_code} status updated.");
    }

    public function ensureWalkIn(Request $request): RedirectResponse
    {
        Gate::authorize('create', Customer::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $customer = $this->customerService->ensureWalkInCustomer($businessId, $request->user()->id);

        return redirect()
            ->back()
            ->with('success', "Walk-in customer {$customer->customer_code} is ready.");
    }

    public function storeContact(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'designation' => ['nullable', 'string', 'max:100'],
            'mobile' => ['required', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:150'],
            'is_primary' => ['boolean'],
        ]);

        $this->customerService->addContact($customer, $request->user()->id, $validated);

        return redirect()->back()->with('success', 'Contact added.');
    }

    public function updateContact(Request $request, Customer $customer, CustomerContact $contact): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $contact->customer_id === $customer->id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'designation' => ['nullable', 'string', 'max:100'],
            'mobile' => ['required', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:150'],
            'is_primary' => ['boolean'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->customerService->updateContact($contact, $request->user()->id, $validated);

        return redirect()->back()->with('success', 'Contact updated.');
    }

    public function destroyContact(Request $request, Customer $customer, CustomerContact $contact): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $contact->customer_id === $customer->id, 404);

        $this->customerService->deleteContact($contact, $request->user()->id);

        return redirect()->back()->with('success', 'Contact removed.');
    }

    public function storeAddress(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'address_type' => ['required', 'in:residential,business,billing,delivery,other'],
            'division' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'upazila' => ['nullable', 'string', 'max:80'],
            'area' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'address_line' => ['required', 'string', 'max:500'],
            'is_primary' => ['boolean'],
        ]);

        $this->customerService->addAddress($customer, $request->user()->id, $validated);

        return redirect()->back()->with('success', 'Address added.');
    }

    public function updateAddress(Request $request, Customer $customer, CustomerAddress $address): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $address->customer_id === $customer->id, 404);

        $validated = $request->validate([
            'address_type' => ['required', 'in:residential,business,billing,delivery,other'],
            'division' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'upazila' => ['nullable', 'string', 'max:80'],
            'area' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'address_line' => ['required', 'string', 'max:500'],
            'is_primary' => ['boolean'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->customerService->updateAddress($address, $request->user()->id, $validated);

        return redirect()->back()->with('success', 'Address updated.');
    }

    public function destroyAddress(Request $request, Customer $customer, CustomerAddress $address): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $address->customer_id === $customer->id, 404);

        $this->customerService->deleteAddress($address, $request->user()->id);

        return redirect()->back()->with('success', 'Address removed.');
    }

    public function storeDocument(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'document_type' => ['required', 'in:trade_license,tin,bin,agreement,other'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $this->customerService->storeDocument(
            $customer,
            $request->user()->id,
            $request->file('file'),
            $validated['title'],
            $validated['document_type'],
        );

        return redirect()->back()->with('success', 'Document uploaded.');
    }

    public function downloadDocument(Request $request, Customer $customer, CustomerDocument $document): BinaryFileResponse
    {
        Gate::authorize('viewPersonalData', Customer::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $document->customer_id === $customer->id, 404);
        abort_unless(Storage::disk('local')->exists($document->file_path), 404);

        return response()->file(Storage::disk('local')->path($document->file_path), [
            'Content-Disposition' => 'inline; filename="'.$document->original_name.'"',
        ]);
    }

    public function destroyDocument(Request $request, Customer $customer, CustomerDocument $document): RedirectResponse
    {
        Gate::authorize('update', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && (int) $document->customer_id === $customer->id, 404);

        $this->customerService->deleteDocument($document, $request->user()->id);

        return redirect()->back()->with('success', 'Document removed.');
    }

    public function showImage(Request $request, Customer $customer): BinaryFileResponse
    {
        Gate::authorize('view', $customer);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);
        abort_unless($customer->image_path && Storage::disk('local')->exists($customer->image_path), 404);

        return response()->file(Storage::disk('local')->path($customer->image_path));
    }

    public function importTemplate(): StreamedResponse
    {
        Gate::authorize('create', Customer::class);

        return $this->importExportService->downloadTemplate();
    }

    public function import(Request $request): JsonResponse
    {
        Gate::authorize('create', Customer::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx', 'max:5120'],
            'mode' => ['required', 'in:create,update'],
            'dry_run' => ['boolean'],
        ]);

        $result = $this->importExportService->import(
            $businessId,
            $request->user()->id,
            $request->file('file'),
            $validated['mode'],
            (bool) ($validated['dry_run'] ?? false),
        );

        return response()->json($result);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('export', Customer::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $format = in_array($request->query('format'), ['csv', 'xlsx'], true)
            ? (string) $request->query('format')
            : 'csv';

        return $this->importExportService->export($businessId, $format);
    }
}
