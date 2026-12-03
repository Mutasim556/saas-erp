<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Services\CustomerGroupPricingService;
use Modules\Grocery\Services\CustomerService;
use Modules\Grocery\Services\POSSettlementPreviewService;
use Modules\Grocery\Services\PaymentSettingsService;
use Modules\Grocery\Services\PosCheckoutService;
use Modules\Grocery\Services\PosDraftService;
use Modules\Grocery\Services\PosSalesUnitService;
use Modules\Grocery\Services\PosWorkspaceService;
use Modules\Grocery\Services\SalesDiscountPolicyService;
use Modules\Grocery\Services\SalesDiscountService;

class PosController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected PosWorkspaceService $posService,
        protected CustomerService $customerService,
        protected PosDraftService $draftService,
        protected PosSalesUnitService $salesUnitService,
        protected CustomerGroupPricingService $pricingService,
        protected SalesDiscountPolicyService $discountPolicyService,
        protected SalesDiscountService $discountService,
        protected PaymentSettingsService $paymentSettingsService,
        protected PosCheckoutService $checkoutService,
        protected POSSettlementPreviewService $settlementPreviewService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customer = $customerId
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($customerId)
            : $this->customerService->ensureWalkInCustomer($business->id, $request->user()->id);

        $categoryId = $request->query('category_id') ? (int) $request->query('category_id') : null;
        $search = trim((string) $request->query('search', ''));
        $page = max(1, (int) $request->query('page', 1));
        $pricingMode = in_array($request->query('pricing_mode'), ['automatic', 'retail', 'wholesale'], true)
            ? (string) $request->query('pricing_mode')
            : 'automatic';
        $availabilityFilter = in_array($request->query('availability_filter'), ['all', 'available', 'out_of_stock', 'missing_price', 'uninitialized'], true)
            ? (string) $request->query('availability_filter')
            : 'all';
        $availableFirst = $request->has('available_first')
            ? filter_var($request->query('available_first'), FILTER_VALIDATE_BOOLEAN)
            : true;
        $allowManualTierOverride = Gate::allows('create', Product::class);

        $catalog = $this->posService->getCatalog(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $categoryId,
            $search ?: null,
            24,
            $page,
            $pricingMode,
            $allowManualTierOverride,
            $availabilityFilter,
            $availableFirst,
        );

        $discountPolicy = $this->discountPolicyService->getEffectivePolicy($business->id, $shop?->id);

        $editingDraftInvoice = null;
        if ($request->query('draft_invoice_id')) {
            $draftInv = SaleInvoice::query()
                ->where('business_id', $business->id)
                ->whereIn('document_status', ['draft', 'validated_draft'])
                ->with('lines')
                ->find((int) $request->query('draft_invoice_id'));

            if ($draftInv) {
                $invCustomer = $draftInv->customer_id
                    ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($draftInv->customer_id)
                    : $customer;
                $invValidated = $this->draftService->validateLines(
                    $business->id,
                    $shop,
                    $warehouse,
                    $invCustomer,
                    $draftInv->lines->map(fn ($l) => [
                        'draft_line_id' => $l->draft_line_id,
                        'variant_id' => $l->variant_id,
                        'variant_unit_id' => $l->variant_unit_id,
                        'barcode' => $l->barcode,
                        'quantity' => $l->quantity,
                        'numerator' => $l->conversion_numerator,
                        'denominator' => $l->conversion_denominator,
                        'unit_price' => $l->unit_price,
                        'original_unit_price' => $l->original_unit_price,
                        'is_price_overridden' => (bool) $l->is_price_overridden,
                        'override_reason' => $l->override_reason,
                        'pricing_tier' => $l->pricing_tier,
                        'line_discount_type' => $l->line_discount_type,
                        'line_discount_input' => $l->line_discount_input,
                        'line_discount_reason' => $l->line_discount_reason,
                        'discount_approval_id' => $l->discount_approval_id,
                        'previous_tax_rate_version_id' => $l->tax_rate_version_id,
                        'notes' => $l->notes,
                    ])->all(),
                    $draftInv->pricing_mode,
                    $allowManualTierOverride,
                    $allowManualTierOverride,
                    [
                        'invoice_discount_type' => $draftInv->invoice_discount_type,
                        'invoice_discount_input' => $draftInv->invoice_discount_input,
                        'invoice_discount_reason' => $draftInv->invoice_discount_reason,
                    ],
                    $request->user(),
                );

                $editingDraftInvoice = [
                    'id' => $draftInv->id,
                    'draft_reference' => $draftInv->draft_reference,
                    'version' => $draftInv->version,
                    'customer_id' => $draftInv->customer_id ? (string) $draftInv->customer_id : '',
                    'pricing_mode' => $draftInv->pricing_mode,
                    'notes' => $draftInv->notes ?? '',
                    'invoice_discount_type' => $draftInv->invoice_discount_type,
                    'invoice_discount_input' => $draftInv->invoice_discount_input,
                    'invoice_discount_amount' => $invValidated['invoice_discount_amount'],
                    'invoice_discount_reason' => $draftInv->invoice_discount_reason ?? '',
                    'items' => $invValidated['items'],
                    'tax_summary_json' => $invValidated['tax_summary_json'],
                ];
            }
        }

        $resumedHeldSale = null;
        if ($request->filled('held_sale_id')) {
            $candidate = \Modules\Grocery\Models\HeldSale::query()
                ->where('business_id', $business->id)
                ->whereIn('status', ['held', 'in_progress'])
                ->find((int) $request->query('held_sale_id'));

            if ($candidate && ($candidate->status === 'held' || (int) $candidate->resumed_by === (int) $request->user()?->id)) {
                $resumedHeldSale = $candidate;
            }
        }

        return Inertia::render('Grocery::Pos/Index', [
            'resumedHeldSale' => $resumedHeldSale,
            'business' => ['id' => $business->id, 'name' => $business->name, 'logo' => $business->logo],
            'shop' => $shop ? ['id' => $shop->id, 'name' => $shop->name, 'code' => $shop->code] : null,
            'warehouse' => $warehouse ? ['id' => $warehouse->id, 'name' => $warehouse->name, 'code' => $warehouse->code] : null,
            'operator' => ['id' => $request->user()->id, 'name' => $request->user()->name],
            'can' => [
                'override_price' => $allowManualTierOverride,
                'override_tier' => $allowManualTierOverride,
                'view_confidential_cost' => $allowManualTierOverride,
                'exceed_discount_limit' => $allowManualTierOverride,
            ],
            'discountPolicy' => [
                'enable_product_discount' => (bool) $discountPolicy->enable_product_discount,
                'enable_invoice_discount' => (bool) $discountPolicy->enable_invoice_discount,
                'max_cashier_product_pct' => (string) $discountPolicy->max_cashier_product_pct,
                'max_cashier_invoice_pct' => (string) $discountPolicy->max_cashier_invoice_pct,
                'max_combined_pct' => (string) $discountPolicy->max_combined_pct,
                'require_reason' => (bool) $discountPolicy->require_reason,
                'product_presets' => $discountPolicy->product_presets ?? [5, 10, 15, 20],
                'invoice_presets' => $discountPolicy->invoice_presets ?? [2, 5, 10, 15],
                'is_elevated_user' => $allowManualTierOverride,
            ],
            'discountReasons' => $this->discountPolicyService->getActiveReasons($business->id),
            'paymentConfig' => $this->paymentSettingsService->getMethodsForPos($business->id, $shop),
            'editingDraftInvoice' => $editingDraftInvoice,
            'categories' => $this->posService->getCategories($business->id),
            'customers' => $this->posService->getCustomers($business->id),
            'selectedCustomerId' => $customer?->id ? (string) $customer->id : '',
            'customerSummary' => $customer ? $this->posService->getCustomerFinancialSummary($business->id, $customer) : null,
            'catalog' => $catalog,
            'filters' => [
                'category_id' => $categoryId ? (string) $categoryId : 'all',
                'search' => $search,
                'pricing_mode' => $pricingMode,
                'availability_filter' => $availabilityFilter,
                'available_first' => $availableFirst,
            ],
        ]);
    }

    public function catalog(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customer = $customerId
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($customerId)
            : null;

        $categoryId = $request->query('category_id') && $request->query('category_id') !== 'all'
            ? (int) $request->query('category_id')
            : null;
        $search = trim((string) $request->query('search', ''));
        $page = max(1, (int) $request->query('page', 1));
        $pricingMode = in_array($request->query('pricing_mode'), ['automatic', 'retail', 'wholesale'], true)
            ? (string) $request->query('pricing_mode')
            : 'automatic';
        $availabilityFilter = in_array($request->query('availability_filter'), ['all', 'available', 'out_of_stock', 'missing_price', 'uninitialized'], true)
            ? (string) $request->query('availability_filter')
            : 'all';
        $availableFirst = $request->has('available_first')
            ? filter_var($request->query('available_first'), FILTER_VALIDATE_BOOLEAN)
            : true;

        return response()->json($this->posService->getCatalog(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $categoryId,
            $search ?: null,
            24,
            $page,
            $pricingMode,
            Gate::allows('create', Product::class),
            $availabilityFilter,
            $availableFirst,
        ));
    }

    public function scan(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customer = $customerId
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($customerId)
            : null;

        $barcode = (string) $request->query('barcode', '');
        $pricingMode = in_array($request->query('pricing_mode'), ['automatic', 'retail', 'wholesale'], true)
            ? (string) $request->query('pricing_mode')
            : 'automatic';

        return response()->json($this->posService->scanBarcode(
            $business->id,
            $shop,
            $warehouse,
            $barcode,
            $customer,
            $pricingMode,
            Gate::allows('create', Product::class),
        ));
    }

    public function customers(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $search = trim((string) $request->query('search', ''));

        return response()->json([
            'customers' => $this->posService->getCustomers($business->id, $search ?: null),
        ]);
    }

    public function customerSummary(Request $request, Customer $customer): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $customer->business_id === $business->id, 404);

        return response()->json($this->posService->getCustomerFinancialSummary($business->id, $customer));
    }

    public function storeCustomer(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'name_bn' => ['nullable', 'string', 'max:180'],
            'primary_phone' => ['nullable', 'string', 'max:40'],
            'address_line' => ['nullable', 'string', 'max:500'],
            'pricing_preference' => ['nullable', 'in:retail,wholesale'],
        ]);

        $customer = $this->customerService->createCustomer($business->id, $request->user()->id, [
            'identity_type' => 'individual',
            'customer_type' => 'retail',
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'primary_phone' => $validated['primary_phone'] ?? null,
            'address_line' => $validated['address_line'] ?? null,
            'pricing_preference' => $validated['pricing_preference'] ?? 'retail',
            'registration_shop_id' => $shop?->id,
            'preferred_shop_id' => $shop?->id,
            'status' => 'active',
        ]);

        return response()->json([
            'customer' => [
                'id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'name_bn' => $customer->name_bn,
                'primary_phone' => $customer->primary_phone,
                'is_walk_in' => false,
                'pricing_preference' => $customer->pricing_preference ?? 'retail',
                'group_name' => null,
            ],
            'summary' => $this->posService->getCustomerFinancialSummary($business->id, $customer),
        ], 201);
    }

    public function customerModalData(Request $request, Customer $customer): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $customer->business_id === $business->id, 404);

        return response()->json($this->posService->getCustomerModalData($business->id, $customer));
    }

    public function showDraft(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);
        $workspaceKey = substr(trim((string) $request->query('workspace_key', 'default')), 0, 64) ?: 'default';

        return response()->json([
            'draft' => $this->draftService->loadAndRevalidateDraft(
                $business->id,
                $request->user()->id,
                $shop,
                $warehouse,
                $workspaceKey,
            ),
        ]);
    }

    public function saveDraft(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'workspace_key' => ['nullable', 'string', 'max:64'],
            'expected_version' => ['nullable', 'integer', 'min:0'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric'],
            'invoice_discount_reason_id' => ['nullable', 'integer'],
            'invoice_discount_reason' => ['nullable', 'string', 'max:120'],
            'invoice_discount_note' => ['nullable', 'string', 'max:255'],
            'discount_approval_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['nullable', 'array'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.override_by' => ['nullable', 'integer'],
            'items.*.override_at' => ['nullable', 'string'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.line_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'items.*.line_discount_input' => ['nullable', 'numeric'],
            'items.*.line_discount_reason_id' => ['nullable', 'integer'],
            'items.*.line_discount_reason' => ['nullable', 'string', 'max:120'],
            'items.*.line_discount_note' => ['nullable', 'string', 'max:255'],
            'items.*.discount_approval_id' => ['nullable', 'integer'],
            'items.*.previous_tax_rate_version_id' => ['nullable', 'integer'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $workspaceKey = trim((string) ($validated['workspace_key'] ?? 'default')) ?: 'default';
        $allowAuth = Gate::allows('create', Product::class);
        $result = $this->draftService->saveDraft(
            $business->id,
            $request->user()->id,
            $shop,
            $warehouse,
            $workspaceKey,
            $validated,
            $allowAuth,
            $allowAuth,
        );

        if (! empty($result['conflict'])) {
            return response()->json($result, 409);
        }

        return response()->json($result);
    }

    public function clearDraft(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $workspaceKey = substr(trim((string) $request->query('workspace_key', 'default')), 0, 64) ?: 'default';

        $this->draftService->clearDraft($business->id, $request->user()->id, $workspaceKey);

        return response()->json(['cleared' => true]);
    }

    public function revalidateDraft(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric'],
            'invoice_discount_reason_id' => ['nullable', 'integer'],
            'invoice_discount_reason' => ['nullable', 'string', 'max:120'],
            'invoice_discount_note' => ['nullable', 'string', 'max:255'],
            'discount_approval_id' => ['nullable', 'integer'],
            'items' => ['present', 'array'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.override_by' => ['nullable', 'integer'],
            'items.*.override_at' => ['nullable', 'string'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.line_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'items.*.line_discount_input' => ['nullable', 'numeric'],
            'items.*.line_discount_reason_id' => ['nullable', 'integer'],
            'items.*.line_discount_reason' => ['nullable', 'string', 'max:120'],
            'items.*.line_discount_note' => ['nullable', 'string', 'max:255'],
            'items.*.discount_approval_id' => ['nullable', 'integer'],
            'items.*.previous_tax_rate_version_id' => ['nullable', 'integer'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;
        $pricingMode = (string) ($validated['pricing_mode'] ?? 'automatic');
        $allowAuth = Gate::allows('create', Product::class);

        return response()->json($this->draftService->validateLines(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $validated['items'],
            $pricingMode,
            $allowAuth,
            $allowAuth,
            [
                'invoice_discount_type' => $validated['invoice_discount_type'] ?? 'none',
                'invoice_discount_input' => $validated['invoice_discount_input'] ?? '0',
                'invoice_discount_reason_id' => $validated['invoice_discount_reason_id'] ?? null,
                'invoice_discount_reason' => $validated['invoice_discount_reason'] ?? null,
                'invoice_discount_note' => $validated['invoice_discount_note'] ?? null,
                'discount_approval_id' => $validated['discount_approval_id'] ?? null,
            ],
            $request->user(),
        ));
    }

    public function calculateByAmount(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'variant_unit_id' => ['nullable', 'integer'],
            'requested_amount' => ['required', 'numeric', 'gt:0'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
        ]);

        $variant = ProductVariant::query()
            ->where('business_id', $business->id)
            ->with(['product', 'baseUnit', 'variantUnits.unit'])
            ->findOrFail((int) $validated['variant_id']);

        $variantUnit = ! empty($validated['variant_unit_id'])
            ? $variant->variantUnits->firstWhere('id', (int) $validated['variant_unit_id'])
            : null;

        if (! empty($validated['variant_unit_id']) && ! $this->salesUnitService->isSalesUnitAuthorized($variantUnit)) {
            return response()->json([
                'allowed' => false,
                'message' => 'Selected sales unit is not authorized for POS sales.',
            ], 422);
        }

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;

        return response()->json($this->salesUnitService->calculateByAmount(
            $business->id,
            $variant,
            $variantUnit,
            (string) $validated['requested_amount'],
            $customer,
            $shop?->id,
            $validated['pricing_mode'] ?? null,
        ));
    }

    public function convertLineUnit(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'from_variant_unit_id' => ['nullable', 'integer'],
            'to_variant_unit_id' => ['nullable', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
        ]);

        $variant = ProductVariant::query()
            ->where('business_id', $business->id)
            ->with(['product', 'baseUnit', 'variantUnits.unit'])
            ->findOrFail((int) $validated['variant_id']);

        $fromUnit = ! empty($validated['from_variant_unit_id'])
            ? $variant->variantUnits->firstWhere('id', (int) $validated['from_variant_unit_id'])
            : null;
        $toUnit = ! empty($validated['to_variant_unit_id'])
            ? $variant->variantUnits->firstWhere('id', (int) $validated['to_variant_unit_id'])
            : null;

        if (! empty($validated['to_variant_unit_id']) && ! $this->salesUnitService->isSalesUnitAuthorized($toUnit)) {
            return response()->json(['message' => 'Target sales unit is not authorized.'], 422);
        }

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;

        return response()->json($this->salesUnitService->convertLineUnit(
            $business->id,
            $variant,
            $fromUnit,
            $toUnit,
            (string) $validated['quantity'],
            $customer,
            $shop?->id,
            $validated['pricing_mode'] ?? null,
        ));
    }

    public function pricingDetails(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'variant_unit_id' => ['nullable', 'integer'],
            'quantity' => ['nullable', 'numeric', 'gt:0'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
        ]);

        $variant = ProductVariant::query()
            ->where('business_id', $business->id)
            ->with(['product:id,name,name_bn', 'baseUnit:id,name,short_name', 'variantUnits.unit:id,name,short_name'])
            ->findOrFail((int) $validated['variant_id']);

        $variantUnitId = ! empty($validated['variant_unit_id']) ? (int) $validated['variant_unit_id'] : null;
        $variantUnit = $variantUnitId ? $variant->variantUnits->firstWhere('id', $variantUnitId) : null;
        $qty = (string) ($validated['quantity'] ?? '1');

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;

        $includeConfidential = Gate::allows('create', Product::class);
        $pricingMode = (string) ($validated['pricing_mode'] ?? 'automatic');
        $explicitTier = in_array($pricingMode, ['retail', 'wholesale'], true) ? $pricingMode : null;

        $applied = $this->pricingService->resolvePrice(
            $business->id,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnitId,
            $qty,
            null,
            $explicitTier,
            null,
            null,
            $includeConfidential,
            $includeConfidential,
        );

        $retail = $this->pricingService->resolvePrice(
            $business->id,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnitId,
            $qty,
            null,
            'retail',
            null,
            null,
            $includeConfidential,
            true,
        );

        $wholesale = $this->pricingService->resolvePrice(
            $business->id,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnitId,
            $qty,
            null,
            'wholesale',
            null,
            null,
            $includeConfidential,
            true,
        );

        return response()->json([
            'variant_id' => $variant->id,
            'product_name' => $variant->product?->name ?? $variant->name,
            'product_name_bn' => $variant->product?->name_bn,
            'variant_name' => $variant->name,
            'sku' => $variant->sku,
            'unit_short_name' => $variantUnit?->unit?->short_name ?? $variant->baseUnit?->short_name ?? 'pcs',
            'shop_name' => $shop?->name ?? 'Business Default',
            'applied' => $applied,
            'retail' => $retail,
            'wholesale' => $wholesale,
            'can_view_confidential' => $includeConfidential,
        ]);
    }

    public function overrideLinePrice(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'variant_unit_id' => ['nullable', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'proposed_price' => ['required', 'numeric', 'gte:0'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
        ]);

        $variant = ProductVariant::query()
            ->where('business_id', $business->id)
            ->findOrFail((int) $validated['variant_id']);

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;

        $explicitTier = in_array($validated['pricing_mode'] ?? null, ['retail', 'wholesale'], true)
            ? (string) $validated['pricing_mode']
            : null;

        $current = $this->pricingService->resolvePrice(
            $business->id,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            ! empty($validated['variant_unit_id']) ? (int) $validated['variant_unit_id'] : null,
            (string) $validated['quantity'],
            null,
            $explicitTier,
            null,
            null,
            false,
            true,
        );

        $proposed = number_format((float) $validated['proposed_price'], 4, '.', '');
        $minSelling = $current['minimum_selling_price'] ?? null;

        if ($minSelling !== null && bccomp($proposed, (string) $minSelling, 4) < 0) {
            return response()->json([
                'message' => "Proposed price (৳{$proposed}) violates minimum selling price protection (৳{$minSelling}).",
            ], 422);
        }

        return response()->json([
            'approved' => true,
            'variant_id' => $variant->id,
            'original_unit_price' => $current['resolved_price'] ?? $proposed,
            'overridden_unit_price' => rtrim(rtrim($proposed, '0'), '.') ?: '0',
            'override_reason' => trim((string) $validated['reason']),
            'override_by' => $request->user()->id,
            'override_at' => now()->toIso8601String(),
        ]);
    }

    public function previewReprice(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'items' => ['present', 'array'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.override_by' => ['nullable', 'integer'],
            'items.*.override_at' => ['nullable', 'string'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find((int) $validated['customer_id'])
            : null;
        $pricingMode = (string) ($validated['pricing_mode'] ?? 'automatic');
        $allowAuth = Gate::allows('create', Product::class);

        return response()->json($this->draftService->previewReprice(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $validated['items'],
            $pricingMode,
            $allowAuth,
            $allowAuth,
            [],
            $request->user(),
        ));
    }

    public function validateDiscounts(Request $request): JsonResponse
    {
        return $this->revalidateDraft($request);
    }

    public function approveDiscount(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'scope' => ['required', 'in:line,invoice,combined'],
            'pos_draft_id' => ['nullable', 'integer'],
            'draft_version' => ['nullable', 'integer', 'min:0'],
            'draft_line_id' => ['nullable', 'string', 'max:64'],
            'variant_id' => ['nullable', 'integer'],
            'quantity' => ['nullable', 'numeric'],
            'unit_price' => ['nullable', 'numeric'],
            'customer_id' => ['nullable', 'integer'],
            'eligible_base' => ['nullable', 'numeric'],
            'final_line_amount' => ['nullable', 'numeric'],
            'discount_type' => ['required', 'in:fixed,percentage'],
            'discount_value' => ['required', 'numeric', 'gte:0'],
            'discount_amount' => ['required', 'numeric', 'gte:0'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $scope = (string) $validated['scope'];
        $payloadHash = match ($scope) {
            'line' => $this->discountService->buildLineApprovalHash(
                (int) ($validated['variant_id'] ?? 0),
                (string) ($validated['quantity'] ?? '0'),
                (string) ($validated['unit_price'] ?? '0'),
                (string) $validated['discount_type'],
                (string) $validated['discount_value'],
            ),
            'invoice' => $this->discountService->buildInvoiceApprovalHash(
                ! empty($validated['customer_id']) ? (int) $validated['customer_id'] : null,
                (string) ($validated['eligible_base'] ?? '0'),
                (string) $validated['discount_type'],
                (string) $validated['discount_value'],
            ),
            default => $this->discountService->buildCombinedApprovalHash(
                (int) ($validated['variant_id'] ?? 0),
                (string) ($validated['quantity'] ?? '0'),
                (string) ($validated['unit_price'] ?? '0'),
                (string) ($validated['final_line_amount'] ?? '0'),
            ),
        };

        $approval = $this->discountService->recordApproval(
            $business->id,
            $shop?->id,
            ! empty($validated['pos_draft_id']) ? (int) $validated['pos_draft_id'] : null,
            (int) ($validated['draft_version'] ?? 0),
            $scope,
            $validated['draft_line_id'] ?? null,
            (string) $validated['discount_type'],
            (string) $validated['discount_value'],
            (string) $validated['discount_amount'],
            $payloadHash,
            trim((string) $validated['reason']),
            $request->user()->id,
            $request->user()->id,
        );

        return response()->json([
            'approved' => true,
            'approval_id' => $approval->id,
            'scope' => $approval->scope,
            'approved_at' => $approval->approved_at?->toIso8601String(),
        ]);
    }

    public function checkout(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'idempotency_key' => ['required', 'string', 'max:100'],
            'workspace_key' => ['nullable', 'string', 'max:80'],
            'sale_invoice_id' => ['nullable', 'integer'],
            'expected_version' => ['nullable', 'integer', 'min:1'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric'],
            'invoice_discount_reason' => ['nullable', 'string', 'max:120'],
            'discount_approval_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'payment_notes' => ['nullable', 'string', 'max:500'],
            'record_recovery_on_failure' => ['nullable', 'boolean'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.line_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'items.*.line_discount_input' => ['nullable', 'numeric'],
            'items.*.line_discount_reason' => ['nullable', 'string', 'max:120'],
            'items.*.discount_approval_id' => ['nullable', 'integer'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
            'tenders' => ['nullable', 'array'],
            'tenders.*.tender_key' => ['required_with:tenders', 'string', 'max:64'],
            'tenders.*.payment_method_id' => ['required_with:tenders', 'integer'],
            'tenders.*.financial_account_id' => ['nullable', 'integer'],
            'tenders.*.tendered_amount' => ['required_with:tenders', 'numeric', 'gt:0'],
            'tenders.*.external_reference' => ['nullable', 'string', 'max:120'],
            'tenders.*.is_confirmed' => ['nullable', 'boolean'],
            'settlement' => ['nullable', 'array'],
            'settlement.advance_to_invoice' => ['nullable', 'numeric', 'min:0'],
            'settlement.advance_to_previous' => ['nullable', 'numeric', 'min:0'],
            'settlement.payment_to_previous' => ['nullable', 'numeric', 'min:0'],
            'settlement.excess_resolution' => ['nullable', 'in:none,create_advance'],
            'settlement.credit_term_days' => ['nullable', 'integer', 'min:0'],
            'settlement.custom_due_date' => ['nullable', 'date'],
            'settlement.manual_obligations' => ['nullable', 'array'],
            'allow_credit_override' => ['nullable', 'boolean'],
        ]);

        $allowAuth = Gate::allows('create', Product::class);
        $result = $this->checkoutService->checkout(
            $business->id,
            $shop,
            $warehouse,
            $request->user(),
            $validated,
            $allowAuth,
            $allowAuth,
        );

        $payRef = $result['payment']?->payment_reference;

        return response()->json([
            'status' => $result['status'],
            'idempotent_replay' => $result['idempotent_replay'],
            'invoice' => $result['invoice'],
            'payment' => $result['payment'],
            'message' => $payRef
                ? "Sale {$result['invoice']->invoice_number} completed ({$payRef})."
                : "Sale {$result['invoice']->invoice_number} completed (Credit / Advance Settlement).",
        ], $result['idempotent_replay'] ? 200 : 201);
    }

    public function settlementPreview(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'customer_id' => ['nullable', 'integer'],
            'invoice_amount' => ['required', 'numeric', 'min:0'],
            'settlement' => ['nullable', 'array'],
            'tenders' => ['nullable', 'array'],
        ]);

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->findOrFail((int) $validated['customer_id'])
            : app(\Modules\Grocery\Services\CustomerService::class)->ensureWalkInCustomer($business->id, $request->user()->id);

        $allowCreditOverride = Gate::allows('create', Product::class);
        $preview = $this->settlementPreviewService->preview(
            $business->id,
            $shop,
            $customer,
            (string) $validated['invoice_amount'],
            is_array($validated['settlement'] ?? null) ? $validated['settlement'] : [],
            is_array($validated['tenders'] ?? null) ? $validated['tenders'] : [],
            $allowCreditOverride,
        );

        return response()->json($preview);
    }

    public function customerObligations(Request $request, Customer $customer): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $customer->business_id === $business->id, 404);

        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $business->id)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('due_date')
            ->orderBy('id')
            ->paginate($perPage);

        return response()->json($obligations);
    }
}
