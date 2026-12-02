<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\PosDraft;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\VariantUnit;

class PosDraftService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerGroupPricingService $pricingService,
        protected ExpiryTrackingService $expiryService,
        protected PosWorkspaceService $workspaceService,
        protected PosSalesUnitService $salesUnitService,
        protected SalesDiscountService $discountService,
        protected SalesTaxCalculationService $taxService,
    ) {}

    /**
     * Load persisted workspace draft and revalidate all lines against live stock & pricing.
     *
     * @return array<string, mixed>|null
     */
    public function loadAndRevalidateDraft(
        int $businessId,
        int $userId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        string $workspaceKey = 'default',
    ): ?array {
        $draft = PosDraft::query()
            ->where('business_id', $businessId)
            ->where('cashier_user_id', $userId)
            ->where('workspace_key', $workspaceKey)
            ->with('items')
            ->first();

        if (! $draft) {
            return null;
        }

        $customer = $draft->customer_id
            ? Customer::query()->where('business_id', $businessId)->with('customerGroup')->find($draft->customer_id)
            : null;

        $itemsPayload = $draft->items->map(fn ($item) => [
            'draft_line_id' => $item->draft_line_id,
            'variant_id' => $item->variant_id,
            'variant_unit_id' => $item->variant_unit_id,
            'barcode' => $item->barcode,
            'quantity' => $item->quantity,
            'numerator' => $item->numerator,
            'denominator' => $item->denominator,
            'unit_price' => $item->unit_price,
            'original_unit_price' => $item->original_unit_price,
            'is_price_overridden' => (bool) $item->is_price_overridden,
            'override_reason' => $item->override_reason,
            'override_by' => $item->override_by,
            'override_at' => $item->override_at?->toIso8601String(),
            'pricing_tier' => $item->pricing_tier,
            'pricing_policy_id' => $item->pricing_policy_id,
            'line_discount_type' => $item->line_discount_type ?? 'none',
            'line_discount_input' => $item->line_discount_input ?? '0',
            'line_discount_reason_id' => $item->line_discount_reason_id,
            'line_discount_reason' => $item->line_discount_reason,
            'line_discount_note' => $item->line_discount_note,
            'discount_approval_id' => $item->discount_approval_id,
            'previous_tax_rate_version_id' => $item->tax_rate_version_id,
            'notes' => $item->notes,
        ])->all();

        $pricingMode = $draft->pricing_mode ?: 'automatic';
        $actor = User::query()->find($userId);
        $invoiceDiscountInput = [
            'invoice_discount_type' => $draft->invoice_discount_type ?? 'none',
            'invoice_discount_input' => $draft->invoice_discount_input ?? '0',
            'invoice_discount_reason_id' => $draft->invoice_discount_reason_id,
            'invoice_discount_reason' => $draft->invoice_discount_reason,
            'invoice_discount_note' => $draft->invoice_discount_note,
            'discount_approval_id' => $draft->discount_approval_id,
        ];
        $revalidated = $this->validateLines($businessId, $shop, $warehouse, $customer, $itemsPayload, $pricingMode, true, false, $invoiceDiscountInput, $actor);

        return [
            'id' => $draft->id,
            'workspace_key' => $draft->workspace_key,
            'shop_id' => $draft->shop_id,
            'warehouse_id' => $draft->warehouse_id,
            'customer_id' => $draft->customer_id ? (string) $draft->customer_id : '',
            'pricing_mode' => $pricingMode,
            'notes' => $draft->notes ?? '',
            'version' => $draft->version,
            'last_synced_at' => $draft->last_synced_at?->toIso8601String(),
            'context_mismatch' => ($shop && $draft->shop_id && (int) $draft->shop_id !== (int) $shop->id)
                || ($warehouse && $draft->warehouse_id && (int) $draft->warehouse_id !== (int) $warehouse->id),
            'items' => $revalidated['items'],
            'gross_subtotal' => $revalidated['gross_subtotal'],
            'total_product_discounts' => $revalidated['total_product_discounts'],
            'subtotal_after_product_discounts' => $revalidated['subtotal_after_product_discounts'],
            'invoice_discount_type' => $revalidated['invoice_discount_type'],
            'invoice_discount_input' => $revalidated['invoice_discount_input'],
            'invoice_discount_amount' => $revalidated['invoice_discount_amount'],
            'invoice_discount_reason_id' => $draft->invoice_discount_reason_id,
            'invoice_discount_reason' => $draft->invoice_discount_reason,
            'invoice_discount_note' => $draft->invoice_discount_note,
            'discount_approval_id' => $draft->discount_approval_id,
            'invoice_discount_error' => $revalidated['invoice_discount_error'],
            'invoice_requires_approval' => $revalidated['invoice_requires_approval'],
            'total_discount_savings' => $revalidated['total_discount_savings'],
            'final_before_tax' => $revalidated['final_before_tax'],
            'included_tax_total' => $revalidated['included_tax_total'],
            'additional_tax_total' => $revalidated['additional_tax_total'],
            'total_tax' => $revalidated['total_tax'],
            'net_sales_excluding_tax' => $revalidated['net_sales_excluding_tax'],
            'final_payable_total' => $revalidated['final_payable_total'],
            'tax_summary_json' => $revalidated['tax_summary_json'],
            'unresolved_tax_count' => $revalidated['unresolved_tax_count'],
            'has_errors' => $revalidated['has_errors'],
        ];
    }

    /**
     * Save draft cart with optimistic multi-tab version check.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function saveDraft(
        int $businessId,
        int $userId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        string $workspaceKey,
        array $payload,
        bool $allowManualTierOverride = true,
        bool $allowManualPriceOverride = false,
    ): array {
        return DB::transaction(function () use ($businessId, $userId, $shop, $warehouse, $workspaceKey, $payload, $allowManualTierOverride, $allowManualPriceOverride) {
            $draft = PosDraft::query()
                ->where('business_id', $businessId)
                ->where('cashier_user_id', $userId)
                ->where('workspace_key', $workspaceKey)
                ->lockForUpdate()
                ->first();

            $expectedVersion = isset($payload['expected_version']) ? (int) $payload['expected_version'] : null;
            if ($draft && $expectedVersion !== null && $expectedVersion > 0 && $draft->version !== $expectedVersion) {
                return [
                    'conflict' => true,
                    'message' => 'This draft was updated in another browser tab. Reload the latest draft before continuing.',
                    'draft' => $this->loadAndRevalidateDraft($businessId, $userId, $shop, $warehouse, $workspaceKey),
                ];
            }

            $customerId = ! empty($payload['customer_id']) ? (int) $payload['customer_id'] : null;
            $customer = $customerId
                ? Customer::query()->where('business_id', $businessId)->with('customerGroup')->find($customerId)
                : null;

            $pricingMode = in_array($payload['pricing_mode'] ?? null, ['automatic', 'retail', 'wholesale'], true)
                ? (string) $payload['pricing_mode']
                : 'automatic';

            $actor = User::query()->find($userId);
            $invoiceDiscountInput = [
                'invoice_discount_type' => $payload['invoice_discount_type'] ?? 'none',
                'invoice_discount_input' => $payload['invoice_discount_input'] ?? '0',
                'invoice_discount_reason_id' => $payload['invoice_discount_reason_id'] ?? null,
                'invoice_discount_reason' => $payload['invoice_discount_reason'] ?? null,
                'invoice_discount_note' => $payload['invoice_discount_note'] ?? null,
                'discount_approval_id' => $payload['discount_approval_id'] ?? null,
            ];

            $validated = $this->validateLines(
                $businessId,
                $shop,
                $warehouse,
                $customer,
                is_array($payload['items'] ?? null) ? $payload['items'] : [],
                $pricingMode,
                $allowManualTierOverride,
                $allowManualPriceOverride,
                $invoiceDiscountInput,
                $actor,
            );

            if (! $draft) {
                $draft = PosDraft::create([
                    'business_id' => $businessId,
                    'shop_id' => $shop?->id,
                    'warehouse_id' => $warehouse?->id,
                    'cashier_user_id' => $userId,
                    'customer_id' => $customer?->id,
                    'pricing_mode' => $pricingMode,
                    'invoice_discount_type' => $validated['invoice_discount_type'],
                    'invoice_discount_input' => $validated['invoice_discount_input'],
                    'invoice_discount_amount' => $validated['invoice_discount_amount'],
                    'invoice_discount_reason_id' => $invoiceDiscountInput['invoice_discount_reason_id'],
                    'invoice_discount_reason' => $invoiceDiscountInput['invoice_discount_reason'],
                    'invoice_discount_note' => $invoiceDiscountInput['invoice_discount_note'],
                    'discount_approval_id' => $invoiceDiscountInput['discount_approval_id'],
                    'included_tax_total' => $validated['included_tax_total'],
                    'additional_tax_total' => $validated['additional_tax_total'],
                    'total_tax' => $validated['total_tax'],
                    'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                    'final_payable_total' => $validated['final_payable_total'],
                    'tax_summary_json' => $validated['tax_summary_json'],
                    'workspace_key' => $workspaceKey,
                    'notes' => $payload['notes'] ?? null,
                    'version' => 1,
                    'last_synced_at' => now(),
                ]);
            } else {
                $draft->update([
                    'shop_id' => $shop?->id,
                    'warehouse_id' => $warehouse?->id,
                    'customer_id' => $customer?->id,
                    'pricing_mode' => $pricingMode,
                    'invoice_discount_type' => $validated['invoice_discount_type'],
                    'invoice_discount_input' => $validated['invoice_discount_input'],
                    'invoice_discount_amount' => $validated['invoice_discount_amount'],
                    'invoice_discount_reason_id' => $invoiceDiscountInput['invoice_discount_reason_id'],
                    'invoice_discount_reason' => $invoiceDiscountInput['invoice_discount_reason'],
                    'invoice_discount_note' => $invoiceDiscountInput['invoice_discount_note'],
                    'discount_approval_id' => $invoiceDiscountInput['discount_approval_id'],
                    'included_tax_total' => $validated['included_tax_total'],
                    'additional_tax_total' => $validated['additional_tax_total'],
                    'total_tax' => $validated['total_tax'],
                    'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                    'final_payable_total' => $validated['final_payable_total'],
                    'tax_summary_json' => $validated['tax_summary_json'],
                    'notes' => array_key_exists('notes', $payload) ? $payload['notes'] : $draft->notes,
                    'version' => $draft->version + 1,
                    'last_synced_at' => now(),
                ]);
            }

            $draft->items()->delete();

            foreach ($validated['items'] as $idx => $line) {
                $draft->items()->create([
                    'draft_line_id' => $line['draft_line_id'],
                    'product_id' => $line['product_id'],
                    'variant_id' => $line['variant_id'],
                    'variant_unit_id' => $line['variant_unit_id'],
                    'barcode' => $line['barcode'],
                    'quantity' => $line['quantity'],
                    'numerator' => $line['numerator'],
                    'denominator' => $line['denominator'],
                    'base_quantity' => $line['base_quantity'],
                    'unit_price' => $line['resolved_price'],
                    'original_unit_price' => $line['original_unit_price'],
                    'is_price_overridden' => (bool) ($line['is_price_overridden'] ?? false),
                    'override_reason' => $line['override_reason'] ?? null,
                    'override_by' => $line['override_by'] ?? null,
                    'override_at' => ! empty($line['override_at']) ? $line['override_at'] : null,
                    'minimum_quantity_applied' => $line['minimum_quantity'] ?? null,
                    'minimum_selling_price' => $line['minimum_selling_price'] ?? null,
                    'line_discount_type' => $line['line_discount_type'] ?? 'none',
                    'line_discount_input' => $line['line_discount_input'] ?? '0',
                    'line_discount_amount' => $line['line_discount_amount'] ?? '0',
                    'line_discount_reason_id' => $line['line_discount_reason_id'] ?? null,
                    'line_discount_reason' => $line['line_discount_reason'] ?? null,
                    'line_discount_note' => $line['line_discount_note'] ?? null,
                    'net_before_invoice_discount' => $line['net_before_invoice_discount'] ?? '0',
                    'allocated_invoice_discount' => $line['allocated_invoice_discount'] ?? '0',
                    'final_line_amount' => $line['final_line_amount'] ?? '0',
                    'discount_excluded' => (bool) ($line['discount_excluded'] ?? false),
                    'discount_approval_id' => $line['discount_approval_id'] ?? null,
                    'tax_profile_id' => $line['tax_profile_id'] ?? null,
                    'tax_rate_version_id' => $line['tax_rate_version_id'] ?? null,
                    'tax_classification' => $line['tax_classification'] ?? null,
                    'tax_inclusion_mode' => $line['tax_inclusion_mode'] ?? null,
                    'tax_rate' => $line['tax_rate'] ?? null,
                    'taxable_base' => $line['taxable_base'] ?? '0',
                    'included_tax_amount' => $line['included_tax_amount'] ?? '0',
                    'additional_tax_amount' => $line['additional_tax_amount'] ?? '0',
                    'net_sales_amount' => $line['net_sales_amount'] ?? '0',
                    'final_payable_amount' => $line['final_payable_amount'] ?? '0',
                    'tax_status' => $line['tax_status'] ?? 'unresolved',
                    'tax_snapshot_json' => $line['tax_snapshot_json'] ?? null,
                    'price_source' => $line['price_source'],
                    'pricing_tier' => $line['pricing_tier'],
                    'pricing_policy_id' => $line['pricing_policy_id'] ?? null,
                    'price_resolved_at' => now(),
                    'notes' => $line['notes'],
                    'sort_order' => $idx,
                ]);
            }

            return [
                'conflict' => false,
                'pricing_mode' => $pricingMode,
                'version' => $draft->version,
                'last_synced_at' => $draft->last_synced_at?->toIso8601String(),
                'items' => $validated['items'],
                'gross_subtotal' => $validated['gross_subtotal'],
                'total_product_discounts' => $validated['total_product_discounts'],
                'subtotal_after_product_discounts' => $validated['subtotal_after_product_discounts'],
                'invoice_discount_type' => $validated['invoice_discount_type'],
                'invoice_discount_input' => $validated['invoice_discount_input'],
                'invoice_discount_amount' => $validated['invoice_discount_amount'],
                'invoice_discount_error' => $validated['invoice_discount_error'],
                'invoice_requires_approval' => $validated['invoice_requires_approval'],
                'total_discount_savings' => $validated['total_discount_savings'],
                'final_before_tax' => $validated['final_before_tax'],
                'included_tax_total' => $validated['included_tax_total'],
                'additional_tax_total' => $validated['additional_tax_total'],
                'total_tax' => $validated['total_tax'],
                'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                'final_payable_total' => $validated['final_payable_total'],
                'tax_summary_json' => $validated['tax_summary_json'],
                'unresolved_tax_count' => $validated['unresolved_tax_count'],
                'has_errors' => $validated['has_errors'],
            ];
        });
    }

    public function clearDraft(int $businessId, int $userId, string $workspaceKey = 'default'): void
    {
        PosDraft::query()
            ->where('business_id', $businessId)
            ->where('cashier_user_id', $userId)
            ->where('workspace_key', $workspaceKey)
            ->delete();
    }

    /**
     * Authoritative server-side draft line validation (quantity precision, unit conversion,
     * cumulative variant base-unit demand, G033 batch/expiry restrictions, and G021/G022 pricing).
     *
     * @param  array<int, array<string, mixed>>  $rawItems
     * @return array<string, mixed>
     */
    public function validateLines(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ?Customer $customer,
        array $rawItems,
        string $pricingMode = 'automatic',
        bool $allowManualTierOverride = true,
        bool $allowManualPriceOverride = false,
        array $invoiceDiscountInput = [],
        ?User $actor = null,
    ): array {
        $today = $this->expiryService->getBusinessToday($businessId);
        $variantIds = array_values(array_unique(array_filter(array_map(fn ($r) => (int) ($r['variant_id'] ?? 0), $rawItems))));

        $variants = empty($variantIds)
            ? collect()
            : ProductVariant::query()
                ->where('business_id', $businessId)
                ->whereIn('id', $variantIds)
                ->with([
                    'product:id,name,name_bn,code,category_id,product_type,image,status,tax_profile_id,tax_inclusion_override',
                    'product.category:id,name,icon,color,tax_profile_id,tax_inclusion_override',
                    'baseUnit:id,name,short_name,allow_decimal,decimal_precision',
                    'variantUnits.unit:id,name,short_name,allow_decimal,decimal_precision',
                ])
                ->get()
                ->keyBy('id');

        $stocks = $warehouse && ! empty($variantIds)
            ? StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->whereIn('variant_id', $variantIds)
                ->get()
                ->keyBy('variant_id')
            : collect();

        $batchBalances = $warehouse && ! empty($variantIds)
            ? BatchStockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->whereIn('variant_id', $variantIds)
                ->where('quantity_on_hand', '>', 0)
                ->with('batch')
                ->get()
                ->groupBy('variant_id')
            : collect();

        // Precompute eligible base stock per variant
        $eligibleBaseByVariant = [];
        foreach ($variantIds as $vid) {
            $stock = $stocks->get($vid);
            $onHand = $stock ? (string) $stock->quantity_on_hand : '0.000000';
            $restricted = '0.000000';

            foreach ($batchBalances->get($vid, collect()) as $bb) {
                $batch = $bb->batch;
                if (! $batch) {
                    continue;
                }
                $eval = $this->expiryService->evaluateBatch($batch, $today);
                if ($batch->status !== BatchStatus::Active || ! $eval['is_eligible_for_sale']) {
                    $restricted = bcadd($restricted, (string) $bb->quantity_on_hand, self::SCALE);
                }
            }

            $eligibleBaseByVariant[$vid] = bccomp($onHand, $restricted, self::SCALE) >= 0
                ? bcsub($onHand, $restricted, self::SCALE)
                : '0.000000';
        }

        // First pass: resolve each line's unit, conversion, price, and accumulate base demand per variant
        $cumulativeBaseDemand = [];
        $prepared = [];

        foreach ($rawItems as $raw) {
            $variantId = (int) ($raw['variant_id'] ?? 0);
            /** @var ProductVariant|null $variant */
            $variant = $variants->get($variantId);
            if (! $variant) {
                continue;
            }

            $variantUnitId = ! empty($raw['variant_unit_id']) ? (int) $raw['variant_unit_id'] : null;
            /** @var VariantUnit|null $variantUnit */
            $variantUnit = $variantUnitId
                ? $variant->variantUnits->firstWhere('id', $variantUnitId)
                : null;

            $numerator = $variantUnit ? (string) ($variantUnit->numerator ?? '1') : '1.000000';
            $denominator = $variantUnit ? (string) ($variantUnit->denominator ?? '1') : '1.000000';
            $factor = bccomp($denominator, '0', self::SCALE) > 0
                ? bcdiv($numerator, $denominator, self::SCALE)
                : '1.000000';

            $qtyStr = number_format((float) ($raw['quantity'] ?? 0), self::SCALE, '.', '');
            $baseQty = bcmul($qtyStr, $factor, self::SCALE);

            $cumulativeBaseDemand[$variantId] = bcadd(
                $cumulativeBaseDemand[$variantId] ?? '0.000000',
                $baseQty,
                self::SCALE,
            );

            $prepared[] = [
                'raw' => $raw,
                'variant' => $variant,
                'variant_unit' => $variantUnit,
                'variant_unit_id' => $variantUnit?->id,
                'numerator' => $numerator,
                'denominator' => $denominator,
                'factor' => $factor,
                'qty' => $qtyStr,
                'base_qty' => $baseQty,
            ];
        }

        // Second pass: evaluate validation status & compute exact subtotals
        $validatedItems = [];
        $grossSubtotal = '0.00';
        $hasErrors = false;

        foreach ($prepared as $entry) {
            $raw = $entry['raw'];
            /** @var ProductVariant $variant */
            $variant = $entry['variant'];
            /** @var VariantUnit|null $variantUnit */
            $variantUnit = $entry['variant_unit'];
            $unitModel = $variantUnit?->unit ?? $variant->baseUnit;

            $isPackaged = ($variant->product?->product_type ?? 'loose') === 'packaged';
            $allowDecimal = ! $isPackaged && (bool) ($unitModel?->allow_decimal ?? false);
            $precision = $allowDecimal ? (int) ($unitModel?->decimal_precision ?? 3) : 0;

            $rawQtyFloat = (float) ($raw['quantity'] ?? 0);
            $validationStatus = 'valid';
            $validationMessage = null;

            $variantStatus = $variant->status instanceof \BackedEnum ? $variant->status->value : $variant->status;
            $productStatus = $variant->product?->status instanceof \BackedEnum ? $variant->product->status->value : $variant->product?->status;

            $baseCheck = $this->salesUnitService->isBaseQuantityRepresentable($variant, $entry['base_qty']);
            $requestedUnitId = ! empty($raw['variant_unit_id']) ? (int) $raw['variant_unit_id'] : null;

            if ($variantStatus !== 'active' || $productStatus !== 'active') {
                $validationStatus = 'product_inactive';
                $validationMessage = 'Product or variant is inactive.';
            } elseif ($requestedUnitId !== null && (! $variantUnit || ! $this->salesUnitService->isSalesUnitAuthorized($variantUnit))) {
                $validationStatus = 'invalid_sales_unit';
                $validationMessage = 'Selected sales unit is inactive or not authorized for POS sales.';
            } elseif ($rawQtyFloat <= 0) {
                $validationStatus = 'invalid_quantity';
                $validationMessage = 'Quantity must be greater than zero.';
            } elseif (! $allowDecimal && floor($rawQtyFloat) !== $rawQtyFloat) {
                $validationStatus = 'invalid_quantity';
                $validationMessage = 'Whole numbers only for this packaged sales unit.';
            } elseif ($allowDecimal && $this->countDecimals((string) ($raw['quantity'] ?? '0')) > $precision) {
                $validationStatus = 'invalid_quantity';
                $validationMessage = "Maximum {$precision} decimal place(s) allowed for {$unitModel?->short_name}.";
            } elseif (! $baseCheck['valid']) {
                $validationStatus = 'invalid_quantity';
                $validationMessage = $baseCheck['message'];
            } elseif (! empty($raw['numerator']) && ! empty($raw['denominator']) && (
                bccomp((string) $raw['numerator'], $entry['numerator'], self::SCALE) !== 0
                || bccomp((string) $raw['denominator'], $entry['denominator'], self::SCALE) !== 0
            )) {
                $validationStatus = 'stale_draft';
                $validationMessage = 'Unit conversion ratio changed since draft was saved. Please review.';
            }

            $explicitTier = in_array($pricingMode, ['retail', 'wholesale'], true) ? $pricingMode : null;
            $eligibleBase = $eligibleBaseByVariant[$variant->id] ?? '0.000000';
            $totalDemandBase = $cumulativeBaseDemand[$variant->id] ?? '0.000000';

            $priceInfo = $this->pricingService->resolvePrice(
                $businessId,
                $variant->id,
                $customer,
                null,
                $shop?->id,
                $variantUnit?->id,
                $entry['qty'],
                null,
                $explicitTier,
                $totalDemandBase,
                null,
                false,
                $allowManualTierOverride,
            );

            $droppedBelowWholesale = false;
            $wholesaleMinQty = $priceInfo['minimum_quantity'] ?? null;

            // In automatic mode, if a wholesale-eligible customer is below wholesale minimum qty,
            // fall back to retail pricing and notify if the line was previously wholesale.
            if ($explicitTier === null && ($priceInfo['status'] ?? '') === 'below_wholesale_minimum') {
                $retailInfo = $this->pricingService->resolvePrice(
                    $businessId,
                    $variant->id,
                    $customer,
                    null,
                    $shop?->id,
                    $variantUnit?->id,
                    $entry['qty'],
                    null,
                    'retail',
                    $totalDemandBase,
                );
                if (($retailInfo['status'] ?? '') === 'resolved') {
                    if (($raw['pricing_tier'] ?? '') === 'wholesale') {
                        $droppedBelowWholesale = true;
                    }
                    $priceInfo = [
                        ...$retailInfo,
                        'minimum_quantity' => $wholesaleMinQty,
                        'warnings' => $priceInfo['warnings'] ?? [],
                    ];
                }
            }

            $isOverridden = ! empty($raw['is_price_overridden']);
            $systemResolvedPrice = $priceInfo['resolved_price'] ?? null;
            $resolvedPrice = $isOverridden && isset($raw['unit_price'])
                ? (string) $raw['unit_price']
                : $systemResolvedPrice;

            $hasSystemPrice = ($priceInfo['status'] ?? '') === 'resolved' && $systemResolvedPrice !== null;

            if ($validationStatus === 'valid') {
                if (! $warehouse) {
                    $validationStatus = 'insufficient_stock';
                    $validationMessage = 'No active selling warehouse selected.';
                } elseif (bccomp($totalDemandBase, $eligibleBase, self::SCALE) > 0) {
                    $validationStatus = 'insufficient_stock';
                    $validationMessage = "Cumulative demand ({$totalDemandBase}) exceeds eligible stock ({$eligibleBase} {$variant->baseUnit?->short_name}).";
                } elseif ($isOverridden) {
                    if (! $allowManualPriceOverride) {
                        $validationStatus = 'unauthorized_override';
                        $validationMessage = 'Manual price override requires owner/manager authorization.';
                    } elseif (empty($raw['override_reason'])) {
                        $validationStatus = 'unauthorized_override';
                        $validationMessage = 'A reason is required for manual price override.';
                    } elseif (
                        ! empty($priceInfo['minimum_selling_price'])
                        && bccomp((string) $resolvedPrice, (string) $priceInfo['minimum_selling_price'], 4) < 0
                    ) {
                        $validationStatus = 'below_minimum_price';
                        $validationMessage = "Overridden price (৳{$resolvedPrice}) is below minimum selling price (৳{$priceInfo['minimum_selling_price']}).";
                    }
                } elseif (($priceInfo['status'] ?? '') === 'tier_not_authorized') {
                    $validationStatus = 'tier_not_authorized';
                    $validationMessage = $priceInfo['warnings'][0] ?? 'Selected pricing tier is not authorized.';
                } elseif (($priceInfo['status'] ?? '') === 'below_wholesale_minimum') {
                    $validationStatus = 'below_wholesale_minimum';
                    $validationMessage = $priceInfo['warnings'][0] ?? 'Quantity is below wholesale minimum.';
                } elseif (($priceInfo['status'] ?? '') === 'cost_unavailable') {
                    $validationStatus = 'missing_price';
                    $validationMessage = $priceInfo['warnings'][0] ?? 'Cost basis unavailable for dynamic price calculation.';
                } elseif (($priceInfo['status'] ?? '') === 'below_minimum_price') {
                    $validationStatus = 'below_minimum_price';
                    $validationMessage = $priceInfo['warnings'][0] ?? 'Resolved price is below minimum selling price.';
                } elseif (! $hasSystemPrice) {
                    $validationStatus = 'missing_price';
                    $tierLabel = $priceInfo['resolved_tier'] ?? 'retail';
                    $validationMessage = $tierLabel === 'wholesale'
                        ? 'Wholesale price is not configured for this product/unit.'
                        : 'Selling price is not configured.';
                } elseif ($droppedBelowWholesale) {
                    $validationStatus = 'price_changed';
                    $validationMessage = "Quantity dropped below wholesale minimum ({$wholesaleMinQty}). Repricing to Retail ৳{$systemResolvedPrice} required.";
                } elseif (! empty($raw['unit_price']) && bccomp((string) $raw['unit_price'], (string) $systemResolvedPrice, 2) !== 0) {
                    $validationStatus = 'price_changed';
                    $validationMessage = "Price changed from ৳{$raw['unit_price']} to ৳{$systemResolvedPrice}.";
                }
            }

            if ($validationStatus !== 'valid') {
                $hasErrors = true;
            }

            $effectivePrice = $resolvedPrice ?? ($raw['unit_price'] ?? null);
            $lineSubtotal = $effectivePrice !== null
                ? number_format((float) bcmul($entry['qty'], (string) $effectivePrice, self::SCALE), 2, '.', '')
                : '0.00';

            if ($effectivePrice !== null) {
                $grossSubtotal = bcadd($grossSubtotal, $lineSubtotal, 2);
            }

            $validatedItems[] = [
                'draft_line_id' => (string) ($raw['draft_line_id'] ?? ($variant->id.':'.($variantUnit?->id ?? 'base'))),
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'variant_unit_id' => $variantUnit?->id,
                'sku' => $variant->sku,
                'name' => $variant->product?->name ?? $variant->name,
                'name_bn' => $variant->product?->name_bn,
                'variant_name' => $variant->name,
                'product_type' => $variant->product?->product_type ?? 'loose',
                'image_path' => $variant->product?->image,
                'category_icon' => $variant->product?->category?->icon,
                'category_color' => $variant->product?->category?->color,
                'barcode' => $raw['barcode'] ?? null,
                'unit_short_name' => $unitModel?->short_name ?? 'pcs',
                'base_unit_short_name' => $variant->baseUnit?->short_name ?? 'pcs',
                'allow_decimal' => $allowDecimal,
                'decimal_precision' => $precision,
                'quantity' => $entry['qty'],
                'numerator' => $entry['numerator'],
                'denominator' => $entry['denominator'],
                'conversion_factor' => $entry['factor'],
                'base_quantity' => $entry['base_qty'],
                'eligible_base_quantity' => $eligibleBase,
                'cumulative_base_demand' => $totalDemandBase,
                'resolved_price' => $resolvedPrice,
                'original_unit_price' => $isOverridden ? ($raw['original_unit_price'] ?? $systemResolvedPrice) : $systemResolvedPrice,
                'is_price_overridden' => $isOverridden,
                'override_reason' => $isOverridden ? ($raw['override_reason'] ?? null) : null,
                'override_by' => $isOverridden ? ($raw['override_by'] ?? null) : null,
                'override_at' => $isOverridden ? ($raw['override_at'] ?? null) : null,
                'previous_price' => $raw['unit_price'] ?? null,
                'price_source' => $isOverridden ? 'manual_override' : ($priceInfo['price_source'] ?? 'catalog'),
                'pricing_tier' => $priceInfo['resolved_tier'] ?? 'retail',
                'pricing_policy_id' => $priceInfo['pricing_policy_id'] ?? null,
                'minimum_quantity' => $priceInfo['minimum_quantity'] ?? null,
                'minimum_selling_price' => $priceInfo['minimum_selling_price'] ?? null,
                'has_pending_approval' => (bool) ($priceInfo['has_pending_approval'] ?? false),
                'line_discount_type' => $raw['line_discount_type'] ?? 'none',
                'line_discount_input' => $raw['line_discount_input'] ?? '0',
                'line_discount_reason_id' => $raw['line_discount_reason_id'] ?? null,
                'line_discount_reason' => $raw['line_discount_reason'] ?? null,
                'line_discount_note' => $raw['line_discount_note'] ?? null,
                'discount_approval_id' => $raw['discount_approval_id'] ?? null,
                'previous_tax_rate_version_id' => $raw['previous_tax_rate_version_id'] ?? null,
                'line_subtotal' => $lineSubtotal,
                'notes' => isset($raw['notes']) ? substr((string) $raw['notes'], 0, 500) : null,
                'validation_status' => $validationStatus,
                'validation_message' => $validationMessage,
            ];
        }

        $discountEval = $this->discountService->evaluateCartDiscounts(
            $businessId,
            $shop,
            $customer,
            $actor,
            $validatedItems,
            $invoiceDiscountInput,
            $variants->all(),
        );

        $taxEval = $this->taxService->evaluateCartTax(
            $businessId,
            $shop,
            $discountEval['items'],
            $variants->all(),
        );

        return [
            'items' => $taxEval['items'],
            'gross_subtotal' => $discountEval['gross_subtotal'],
            'total_product_discounts' => $discountEval['total_product_discounts'],
            'subtotal_after_product_discounts' => $discountEval['subtotal_after_product_discounts'],
            'eligible_invoice_discount_base' => $discountEval['eligible_invoice_discount_base'],
            'invoice_discount_type' => $discountEval['invoice_discount_type'],
            'invoice_discount_input' => $discountEval['invoice_discount_input'],
            'invoice_discount_amount' => $discountEval['invoice_discount_amount'],
            'invoice_discount_error' => $discountEval['invoice_discount_error'],
            'invoice_requires_approval' => $discountEval['invoice_requires_approval'],
            'total_discount_savings' => $discountEval['total_discount_savings'],
            'final_before_tax' => $discountEval['final_before_tax'],
            'included_tax_total' => $taxEval['included_tax_total'],
            'additional_tax_total' => $taxEval['additional_tax_total'],
            'total_tax' => $taxEval['total_tax'],
            'net_sales_excluding_tax' => $taxEval['net_sales_excluding_tax'],
            'exempt_sales' => $taxEval['exempt_sales'],
            'zero_rated_sales' => $taxEval['zero_rated_sales'],
            'outside_scope_sales' => $taxEval['outside_scope_sales'],
            'final_payable_total' => $taxEval['final_payable_total'],
            'tax_summary_json' => $taxEval['breakdown_by_profile'],
            'unresolved_tax_count' => $taxEval['unresolved_tax_count'],
            'policy_summary' => $discountEval['policy_summary'],
            'has_errors' => $hasErrors || $discountEval['has_discount_errors'] || $taxEval['has_tax_errors'],
        ];
    }

    /**
     * Preview cart repricing when customer, pricing mode, shop, or quantities change.
     *
     * @param  array<int, array<string, mixed>>  $rawItems
     * @return array<string, mixed>
     */
    public function previewReprice(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ?Customer $customer,
        array $rawItems,
        string $pricingMode = 'automatic',
        bool $allowManualTierOverride = true,
        bool $allowManualPriceOverride = false,
        array $invoiceDiscountInput = [],
        ?User $actor = null,
    ): array {
        $revalidated = $this->validateLines(
            $businessId,
            $shop,
            $warehouse,
            $customer,
            $rawItems,
            $pricingMode,
            $allowManualTierOverride,
            $allowManualPriceOverride,
            $invoiceDiscountInput,
            $actor,
        );

        $rawByLineId = [];
        foreach ($rawItems as $raw) {
            $rawByLineId[(string) ($raw['draft_line_id'] ?? '')] = $raw;
        }

        $previousSubtotal = '0.00';
        $proposedSubtotal = '0.00';
        $reviewLines = [];
        $hasChanges = false;
        $hasBlockingErrors = false;

        foreach ($revalidated['items'] as $item) {
            $raw = $rawByLineId[$item['draft_line_id']] ?? [];
            $prevPrice = isset($raw['unit_price']) && $raw['unit_price'] !== null ? (string) $raw['unit_price'] : null;
            $prevTier = $raw['pricing_tier'] ?? $item['pricing_tier'];
            $propPrice = $item['resolved_price'] !== null ? (string) $item['resolved_price'] : null;

            $prevLineSub = $prevPrice !== null
                ? number_format((float) bcmul((string) $item['quantity'], $prevPrice, self::SCALE), 2, '.', '')
                : '0.00';
            $propLineSub = $item['line_subtotal'];

            $previousSubtotal = bcadd($previousSubtotal, $prevLineSub, 2);
            $proposedSubtotal = bcadd($proposedSubtotal, $propLineSub, 2);
            $diff = bcsub($propLineSub, $prevLineSub, 2);

            $priceChanged = $prevPrice === null || $propPrice === null || bccomp($prevPrice, $propPrice, 2) !== 0;
            $tierChanged = $prevTier !== $item['pricing_tier'];
            $isInvalid = ! in_array($item['validation_status'], ['valid', 'price_changed'], true);

            if ($priceChanged || $tierChanged || $isInvalid) {
                $hasChanges = true;
            }
            if ($isInvalid) {
                $hasBlockingErrors = true;
            }

            $reason = $item['validation_message'];
            if ($reason === null && ($priceChanged || $tierChanged)) {
                $reason = $tierChanged
                    ? "Tier changed from {$prevTier} to {$item['pricing_tier']}."
                    : "Price updated from ৳{$prevPrice} to ৳{$propPrice}.";
            }

            $reviewLines[] = [
                'draft_line_id' => $item['draft_line_id'],
                'name' => $item['name'],
                'variant_name' => $item['variant_name'],
                'quantity' => $item['quantity'],
                'unit_short_name' => $item['unit_short_name'],
                'previous_tier' => $prevTier,
                'proposed_tier' => $item['pricing_tier'],
                'previous_unit_price' => $prevPrice,
                'proposed_unit_price' => $propPrice,
                'previous_subtotal' => $prevLineSub,
                'proposed_subtotal' => $propLineSub,
                'difference' => $diff,
                'reason' => $reason ?? 'No change',
                'validation_status' => $item['validation_status'],
                'validation_message' => $item['validation_message'],
                'is_price_overridden' => (bool) ($item['is_price_overridden'] ?? false),
                'can_retain_existing' => ! $isInvalid && ! ($item['validation_status'] === 'price_changed' && $prevTier !== $item['pricing_tier']),
            ];
        }

        return [
            'has_changes' => $hasChanges,
            'has_blocking_errors' => $hasBlockingErrors,
            'previous_subtotal' => $previousSubtotal,
            'proposed_subtotal' => $proposedSubtotal,
            'subtotal_difference' => bcsub($proposedSubtotal, $previousSubtotal, 2),
            'lines' => $reviewLines,
            'items' => $revalidated['items'],
        ];
    }

    private function countDecimals(string $value): int
    {
        $trimmed = rtrim(trim($value), '0');
        $pos = strpos($trimmed, '.');
        if ($pos === false) {
            return 0;
        }

        return max(0, strlen($trimmed) - $pos - 1);
    }
}
