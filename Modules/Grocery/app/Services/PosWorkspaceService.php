<?php

namespace Modules\Grocery\Services;

use App\Support\PhoneNormalizer;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockPolicy;
use Modules\Grocery\Models\VariantUnit;

class PosWorkspaceService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerGroupPricingService $pricingService,
        protected ExpiryTrackingService $expiryService,
        protected CustomerCreditValidationService $creditValidationService,
        protected PosSalesUnitService $salesUnitService,
    ) {}

    public function resolveSellingWarehouse(int $businessId, ?Shop $shop): ?Warehouse
    {
        if (! $shop) {
            return null;
        }

        return Warehouse::query()
            ->where('business_id', $businessId)
            ->where('shop_id', $shop->id)
            ->where('status', 'active')
            ->whereNotIn('type', ['damaged', 'quarantine'])
            ->orderBy('id')
            ->first();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getCategories(int $businessId): array
    {
        return Category::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'code', 'icon', 'color'])
            ->toArray();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getCustomers(int $businessId, ?string $search = null): array
    {
        $query = Customer::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with('customerGroup:id,name,pricing_preference')
            ->orderByDesc('is_walk_in')
            ->orderBy('name');

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $normalizedPhone = PhoneNormalizer::normalize($term);
            $digitsOnly = preg_replace('/\D+/', '', $term) ?? '';
            $bdLocalDigits = str_starts_with($digitsOnly, '880')
                ? substr($digitsOnly, 2)
                : $digitsOnly;

            $query->where(function ($q) use ($term, $normalizedPhone, $bdLocalDigits) {
                $q->where('name', 'like', "%{$term}%")
                    ->orWhere('name_bn', 'like', "%{$term}%")
                    ->orWhere('customer_code', 'like', "%{$term}%")
                    ->orWhere('primary_phone', 'like', "%{$term}%")
                    ->orWhere('alternative_phone', 'like', "%{$term}%")
                    ->orWhereHas('customerGroup', fn ($gq) => $gq->where('name', 'like', "%{$term}%"));

                if ($normalizedPhone) {
                    $q->orWhere('primary_phone', $normalizedPhone)
                        ->orWhere('alternative_phone', $normalizedPhone);
                }

                if ($bdLocalDigits !== '' && strlen($bdLocalDigits) >= 4) {
                    $q->orWhere('primary_phone', 'like', "%{$bdLocalDigits}%")
                        ->orWhere('alternative_phone', 'like', "%{$bdLocalDigits}%");
                }
            });
        }

        return $query
            ->limit(50)
            ->get(['id', 'customer_code', 'name', 'name_bn', 'primary_phone', 'alternative_phone', 'is_walk_in', 'pricing_preference', 'customer_group_id'])
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'customer_code' => $c->customer_code,
                'name' => $c->name,
                'name_bn' => $c->name_bn,
                'primary_phone' => $c->primary_phone,
                'is_walk_in' => (bool) $c->is_walk_in,
                'pricing_preference' => $c->is_walk_in ? 'retail' : ($c->pricing_preference ?? 'retail'),
                'group_name' => $c->customerGroup?->name,
                'wholesale_eligible' => $this->pricingService->isCustomerWholesaleEligible($c),
            ])
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function getCustomerFinancialSummary(int $businessId, Customer $customer): array
    {
        $customer->loadMissing('customerGroup:id,name,pricing_preference');

        if ($customer->is_walk_in) {
            return [
                'customer_id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'is_walk_in' => true,
                'group_name' => $customer->customerGroup?->name,
                'pricing_preference' => 'retail',
                'wholesale_eligible' => false,
                'is_initialized' => true,
                'authorization_status' => 'walk_in_cash_only',
                'current_exposure' => '0.000000',
                'overdue_amount' => '0.000000',
                'overdue_count' => 0,
                'available_advance' => '0.000000',
                'credit_limit' => '0.000000',
                'available_unused_limit' => '0.000000',
            ];
        }

        $validation = $this->creditValidationService->validate($businessId, $customer);

        return [
            'customer_id' => $customer->id,
            'customer_code' => $customer->customer_code,
            'name' => $customer->name,
            'is_walk_in' => false,
            'group_name' => $customer->customerGroup?->name,
            'pricing_preference' => $customer->pricing_preference ?? 'retail',
            'wholesale_eligible' => $this->pricingService->isCustomerWholesaleEligible($customer),
            'is_initialized' => (bool) $validation['is_initialized'],
            'authorization_status' => $validation['authorization_status'],
            'current_exposure' => $validation['current_exposure'],
            'overdue_amount' => $validation['overdue_amount'],
            'overdue_count' => $validation['overdue_count'],
            'available_advance' => $validation['available_advance'],
            'credit_limit' => $validation['credit_limit'],
            'available_unused_limit' => $validation['available_unused_limit'],
        ];
    }

    /**
     * Authoritative modal data for Customer Details, Obligations, Collections, and Ledger inside POS.
     *
     * @return array<string, mixed>
     */
    public function getCustomerModalData(int $businessId, Customer $customer): array
    {
        $summary = $this->getCustomerFinancialSummary($businessId, $customer);

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->orderBy('due_date')
            ->limit(25)
            ->get(['id', 'source_reference', 'obligation_date', 'due_date', 'original_amount', 'settled_amount', 'remaining_amount', 'status']);

        $collections = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->orderByDesc('collection_date')
            ->orderByDesc('id')
            ->limit(20)
            ->get(['id', 'collection_number', 'collection_date', 'total_received_amount', 'status']);

        $ledgerEntries = CustomerAccountEntry::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->orderByDesc('effective_date')
            ->orderByDesc('id')
            ->limit(30)
            ->get(['id', 'effective_date', 'reference_number', 'entry_type', 'description', 'receivable_delta', 'advance_delta', 'running_receivable_balance']);

        return [
            'summary' => $summary,
            'customer' => [
                'id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'name_bn' => $customer->name_bn,
                'primary_phone' => $customer->primary_phone,
                'alternative_phone' => $customer->alternative_phone,
                'email' => $customer->email,
                'address_line' => $customer->address_line,
                'pricing_preference' => $customer->pricing_preference,
                'group_name' => $customer->customerGroup?->name,
            ],
            'obligations' => $obligations,
            'collections' => $collections,
            'ledger_entries' => $ledgerEntries,
        ];
    }

    /**
     * Exact business-scoped barcode scan lookup (G054 / G020).
     *
     * @return array<string, mixed>
     */
    public function scanBarcode(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        string $barcodeValue,
        ?Customer $customer = null,
        ?string $pricingMode = null,
        bool $allowManualTierOverride = true,
    ): array {
        $code = trim($barcodeValue);
        if ($code === '') {
            return [
                'status' => 'not_found',
                'message' => 'Enter or scan a barcode.',
            ];
        }

        $matches = Barcode::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->where('barcode', $code)
            ->whereHas('variant', fn ($vq) => $vq->where('status', 'active')->whereHas('product', fn ($pq) => $pq->where('status', 'active')))
            ->with([
                'variant.product:id,name,name_bn,code,category_id,brand_id,product_type,image,status',
                'variant.product.category:id,name,name_bn,icon,color',
                'variant.baseUnit:id,name,short_name,unit_type,allow_decimal,decimal_precision',
                'variant.variantUnits.unit:id,name,short_name,unit_type,allow_decimal,decimal_precision',
                'variantUnit.unit:id,name,short_name,unit_type,allow_decimal,decimal_precision',
            ])
            ->get()
            ->values();

        if ($matches->isEmpty()) {
            return [
                'status' => 'not_found',
                'barcode' => $code,
                'message' => "Unknown barcode '{$code}'. No active product variant matches.",
            ];
        }

        if ($matches->count() > 1) {
            return [
                'status' => 'ambiguous',
                'barcode' => $code,
                'message' => "Barcode '{$code}' matches multiple product variants/units. Select the intended item.",
                'matches' => $matches->map(fn (Barcode $b) => $this->buildCatalogItem(
                    $businessId,
                    $shop,
                    $warehouse,
                    $b->variant,
                    $customer,
                    $b->variantUnit,
                    $pricingMode,
                    $allowManualTierOverride,
                ))->all(),
            ];
        }

        $barcode = $matches->first();
        if (! $this->salesUnitService->isSalesUnitAuthorized($barcode->variantUnit)) {
            return [
                'status' => 'invalid_sales_unit',
                'barcode' => $code,
                'message' => 'This barcode belongs to an inactive or purchase-only unit and cannot be sold in POS.',
            ];
        }

        $item = $this->buildCatalogItem(
            $businessId,
            $shop,
            $warehouse,
            $barcode->variant,
            $customer,
            $barcode->variantUnit,
            $pricingMode,
            $allowManualTierOverride,
        );

        if (! $warehouse) {
            return [
                'status' => 'no_warehouse',
                'barcode' => $code,
                'item' => $item,
                'message' => 'No active selling warehouse configured for this shop.',
            ];
        }

        if (! $item['can_sell']) {
            $reason = match ($item['availability_status']) {
                'not_initialized' => 'Stock is not initialized in the selling warehouse.',
                'out_of_stock' => 'Product is out of stock in the selling warehouse.',
                'fully_restricted' => 'Stock is restricted or expired (G033).',
                default => $item['price_status'] !== 'resolved'
                    ? 'Selling price is not configured for this product/unit.'
                    : 'Product is not eligible for sale.',
            };

            return [
                'status' => $item['price_status'] !== 'resolved' && (float) $item['eligible_quantity'] > 0
                    ? 'price_not_configured'
                    : $item['availability_status'],
                'barcode' => $code,
                'item' => $item,
                'message' => "{$item['name']}: {$reason}",
            ];
        }

        return [
            'status' => 'resolved',
            'barcode' => $code,
            'item' => $item,
            'message' => "Scanned {$item['name']} ({$item['unit_short_name']}).",
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getCatalog(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ?Customer $customer = null,
        ?int $categoryId = null,
        ?string $search = null,
        int $perPage = 24,
        int $page = 1,
        ?string $pricingMode = null,
        bool $allowManualTierOverride = true,
        string $availabilityFilter = 'all',
        bool $availableFirst = true,
    ): array {
        $today = $this->expiryService->getBusinessToday($businessId);

        $query = ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->whereHas('product', function ($pq) use ($categoryId) {
                $pq->where('status', 'active');
                if ($categoryId) {
                    $pq->where('category_id', $categoryId);
                }
            })
            ->with([
                'product:id,name,name_bn,code,category_id,brand_id,product_type,image',
                'product.category:id,name,name_bn,icon,color',
                'product.brand:id,name',
                'baseUnit:id,name,short_name,unit_type,allow_decimal,decimal_precision',
                'variantUnits.unit:id,name,short_name,unit_type,allow_decimal,decimal_precision',
            ])
            ->orderBy('name');

        if ($search !== null && $search !== '') {
            $barcodeVariantIds = Barcode::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->where('barcode', 'like', "%{$search}%")
                ->pluck('variant_id')
                ->all();

            $query->where(function ($q) use ($search, $barcodeVariantIds) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhereHas('product', function ($pq) use ($search) {
                        $pq->where('name', 'like', "%{$search}%")
                            ->orWhere('name_bn', 'like', "%{$search}%")
                            ->orWhere('code', 'like', "%{$search}%")
                            ->orWhereHas('brand', fn ($bq) => $bq->where('name', 'like', "%{$search}%"))
                            ->orWhereHas('category', fn ($cq) => $cq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"));
                    });

                if (! empty($barcodeVariantIds)) {
                    $q->orWhereIn('id', $barcodeVariantIds);
                }
            });
        }

        $variants = $query->get();
        $variantIds = $variants->pluck('id')->all();

        $stockByVariant = $warehouse && ! empty($variantIds)
            ? StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->whereIn('variant_id', $variantIds)
                ->get()
                ->keyBy('variant_id')
            : collect();

        $batchBalancesByVariant = $warehouse && ! empty($variantIds)
            ? BatchStockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->whereIn('variant_id', $variantIds)
                ->where('quantity_on_hand', '>', 0)
                ->with('batch')
                ->get()
                ->groupBy('variant_id')
            : collect();

        $safetyRulesByVariant = $warehouse && ! empty($variantIds)
            ? StockPolicy::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->whereIn('variant_id', $variantIds)
                ->where(fn ($q) => $q->whereNull('warehouse_id')->orWhere('warehouse_id', $warehouse->id))
                ->orderByDesc('warehouse_id')
                ->get()
                ->groupBy('variant_id')
            : collect();

        $items = $variants->map(function (ProductVariant $variant) use (
            $businessId,
            $shop,
            $warehouse,
            $customer,
            $stockByVariant,
            $batchBalancesByVariant,
            $safetyRulesByVariant,
            $today,
            $pricingMode,
            $allowManualTierOverride,
        ) {
            return $this->formatCatalogItem(
                $businessId,
                $shop,
                $warehouse,
                $variant,
                $customer,
                null,
                $stockByVariant->get($variant->id),
                $batchBalancesByVariant->get($variant->id, collect()),
                $safetyRulesByVariant->get($variant->id)?->first(),
                $today,
                $pricingMode,
                $allowManualTierOverride,
            );
        });

        if ($availabilityFilter !== 'all') {
            $items = $items->filter(function (array $item) use ($availabilityFilter, $warehouse) {
                return match ($availabilityFilter) {
                    'available' => (bool) $warehouse && (bool) $item['can_sell'],
                    'out_of_stock' => ($item['availability_status'] ?? '') === 'out_of_stock',
                    'missing_price' => ($item['price_status'] ?? '') !== 'resolved' || $item['resolved_price'] === null,
                    'uninitialized' => ! ($item['stock_initialized'] ?? false) || ($item['availability_status'] ?? '') === 'not_initialized',
                    default => true,
                };
            })->values();
        }

        if ($availableFirst) {
            $items = $items->sortBy(function (array $item) {
                if (($item['can_sell'] ?? false) === true) {
                    return 0;
                }
                if (($item['availability_status'] ?? '') === 'available' || ($item['availability_status'] ?? '') === 'low_stock') {
                    return 1;
                }
                if (($item['availability_status'] ?? '') === 'out_of_stock') {
                    return 2;
                }

                return 3;
            })->values();
        }

        $total = $items->count();
        $sliced = $items->forPage($page, $perPage)->values();

        $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
            $sliced,
            $total,
            $perPage,
            $page,
            ['path' => request()->url(), 'query' => request()->query()],
        );

        return $paginator->toArray();
    }

    private function buildCatalogItem(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ProductVariant $variant,
        ?Customer $customer = null,
        ?VariantUnit $variantUnit = null,
        ?string $pricingMode = null,
        bool $allowManualTierOverride = true,
    ): array {
        $today = $this->expiryService->getBusinessToday($businessId);

        $stock = $warehouse
            ? StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->where('variant_id', $variant->id)
                ->first()
            : null;

        $batchBalances = $warehouse
            ? BatchStockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->where('variant_id', $variant->id)
                ->where('quantity_on_hand', '>', 0)
                ->with('batch')
                ->get()
            : collect();

        $safetyRule = $warehouse
            ? StockPolicy::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->where('variant_id', $variant->id)
                ->where(fn ($q) => $q->whereNull('warehouse_id')->orWhere('warehouse_id', $warehouse->id))
                ->orderByDesc('warehouse_id')
                ->first()
            : null;

        return $this->formatCatalogItem(
            $businessId,
            $shop,
            $warehouse,
            $variant,
            $customer,
            $variantUnit,
            $stock,
            $batchBalances,
            $safetyRule,
            $today,
            $pricingMode,
            $allowManualTierOverride,
        );
    }

    /**
     * @param  \Illuminate\Support\Collection<int, BatchStockBalance>  $batchBalances
     * @return array<string, mixed>
     */
    private function formatCatalogItem(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ProductVariant $variant,
        ?Customer $customer,
        ?VariantUnit $variantUnit,
        ?StockBalance $stock,
        $batchBalances,
        ?StockPolicy $safetyRule,
        $today,
        ?string $pricingMode = null,
        bool $allowManualTierOverride = true,
    ): array {
        $numerator = '1.000000';
        $denominator = '1.000000';
        $factor = '1.000000';
        $baseUnitShort = $variant->baseUnit?->short_name ?? 'pcs';
        $unitShort = $baseUnitShort;
        $activeUnitModel = $variantUnit?->unit ?? $variant->baseUnit;

        if ($variantUnit) {
            $numerator = (string) ($variantUnit->numerator ?? '1');
            $denominator = (string) ($variantUnit->denominator ?? '1');
            $factor = bccomp($denominator, '0', self::SCALE) > 0 ? bcdiv($numerator, $denominator, self::SCALE) : '1.000000';
            $unitShort = $variantUnit->unit?->short_name ?? $baseUnitShort;
        }

        $isPackaged = ($variant->product?->product_type ?? 'loose') === 'packaged';
        $allowDecimal = ! $isPackaged && (bool) ($activeUnitModel?->allow_decimal ?? false);
        $decimalPrecision = $allowDecimal ? (int) ($activeUnitModel?->decimal_precision ?? 3) : 0;

        $explicitTier = in_array($pricingMode, ['retail', 'wholesale'], true) ? $pricingMode : null;
        $priceInfo = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnit?->id,
            '1',
            null,
            $explicitTier,
            null,
            null,
            false,
            $allowManualTierOverride,
        );

        // In automatic mode for wholesale-eligible customers below min qty, preview retail price at qty 1 while keeping wholesale eligibility metadata.
        $retailRef = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnit?->id,
            '1',
            null,
            'retail',
        );

        $wholesaleRef = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            $variantUnit?->id,
            '999999',
            null,
            'wholesale',
            null,
            null,
            false,
            true,
        );

        if ($explicitTier === null && ($priceInfo['status'] ?? '') === 'below_wholesale_minimum' && ($retailRef['status'] ?? '') === 'resolved') {
            $wholesaleMinQty = $priceInfo['minimum_quantity'] ?? $wholesaleRef['minimum_quantity'] ?? null;
            $priceInfo = [
                ...$retailRef,
                'minimum_quantity' => $wholesaleMinQty,
                'warnings' => $priceInfo['warnings'] ?? [],
            ];
        }

        $onHandBase = $stock ? (string) $stock->quantity_on_hand : '0.000000';

        $restrictedBase = '0.000000';
        foreach ($batchBalances as $bb) {
            $batch = $bb->batch;
            if (! $batch) {
                continue;
            }
            $eval = $this->expiryService->evaluateBatch($batch, $today);
            if ($batch->status !== BatchStatus::Active || ! $eval['is_eligible_for_sale']) {
                $restrictedBase = bcadd($restrictedBase, (string) $bb->quantity_on_hand, self::SCALE);
            }
        }

        $eligibleBase = bccomp($onHandBase, $restrictedBase, self::SCALE) >= 0
            ? bcsub($onHandBase, $restrictedBase, self::SCALE)
            : '0.000000';

        $eligibleInUnit = bccomp($factor, '0', self::SCALE) > 0
            ? bcdiv($eligibleBase, $factor, self::SCALE)
            : $eligibleBase;

        $lowThreshold = $safetyRule
            ? (string) ($safetyRule->reorder_point ?? $safetyRule->minimum_stock ?? '0')
            : '0';

        $hasPrice = $priceInfo['status'] === 'resolved' && $priceInfo['resolved_price'] !== null;
        if (! $stock) {
            $availabilityStatus = 'not_initialized';
        } elseif (bccomp($onHandBase, '0', self::SCALE) <= 0) {
            $availabilityStatus = 'out_of_stock';
        } elseif (bccomp($eligibleBase, '0', self::SCALE) <= 0 && bccomp($restrictedBase, '0', self::SCALE) > 0) {
            $availabilityStatus = 'fully_restricted';
        } elseif (bccomp($restrictedBase, '0', self::SCALE) > 0) {
            $availabilityStatus = 'restricted';
        } elseif (bccomp($lowThreshold, '0', self::SCALE) > 0 && bccomp($eligibleBase, $lowThreshold, self::SCALE) <= 0) {
            $availabilityStatus = 'low_stock';
        } else {
            $availabilityStatus = 'available';
        }

        $canSell = $warehouse !== null
            && $hasPrice
            && ($variant->product?->product_type === 'loose'
                ? bccomp($eligibleInUnit, '0', self::SCALE) > 0
                : bccomp($eligibleInUnit, '1', self::SCALE) >= 0);

        $baseUnitPrice = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shop?->id,
            null,
            '1',
            null,
            $explicitTier,
            null,
            null,
            false,
            $allowManualTierOverride,
        );

        $availableUnits = [
            [
                'variant_unit_id' => null,
                'unit_id' => $variant->base_unit_id,
                'unit_short_name' => $baseUnitShort,
                'unit_name' => $variant->baseUnit?->name ?? $baseUnitShort,
                'unit_type' => $variant->baseUnit?->unit_type?->value ?? (string) ($variant->baseUnit?->unit_type ?? ''),
                'numerator' => '1.000000',
                'denominator' => '1.000000',
                'conversion_factor' => '1.000000',
                'allow_decimal' => ! $isPackaged && (bool) ($variant->baseUnit?->allow_decimal ?? false),
                'decimal_precision' => (! $isPackaged && (bool) ($variant->baseUnit?->allow_decimal ?? false))
                    ? (int) ($variant->baseUnit?->decimal_precision ?? 3)
                    : 0,
                'resolved_price' => $baseUnitPrice['resolved_price'],
                'price_status' => $baseUnitPrice['status'],
            ],
        ];

        foreach ($variant->variantUnits ?? [] as $vu) {
            if (! $this->salesUnitService->isSalesUnitAuthorized($vu)) {
                continue;
            }
            $vuNum = (string) ($vu->numerator ?? '1');
            $vuDen = (string) ($vu->denominator ?? '1');
            $vuFactor = bccomp($vuDen, '0', self::SCALE) > 0 ? bcdiv($vuNum, $vuDen, self::SCALE) : '1.000000';
            $vuAllowDecimal = ! $isPackaged && (bool) ($vu->unit?->allow_decimal ?? false);
            $vuPrice = $this->pricingService->resolvePrice(
                $businessId,
                $variant->id,
                $customer,
                null,
                $shop?->id,
                $vu->id,
                '1',
                null,
                $explicitTier,
                null,
                null,
                false,
                $allowManualTierOverride,
            );
            if ($vuPrice['status'] !== 'resolved' && bccomp($vuFactor, '1', self::SCALE) === 0) {
                $vuPrice = $baseUnitPrice;
            }

            $availableUnits[] = [
                'variant_unit_id' => $vu->id,
                'unit_id' => $vu->unit_id,
                'unit_short_name' => $vu->unit?->short_name ?? $baseUnitShort,
                'unit_name' => $vu->unit?->name ?? $vu->unit?->short_name ?? $baseUnitShort,
                'unit_type' => $vu->unit?->unit_type?->value ?? (string) ($vu->unit?->unit_type ?? ''),
                'numerator' => $vuNum,
                'denominator' => $vuDen,
                'conversion_factor' => $vuFactor,
                'allow_decimal' => $vuAllowDecimal,
                'decimal_precision' => $vuAllowDecimal ? (int) ($vu->unit?->decimal_precision ?? 3) : 0,
                'resolved_price' => $vuPrice['resolved_price'],
                'price_status' => $vuPrice['status'],
            ];
        }

        return [
            'id' => $variant->id,
            'product_id' => $variant->product_id,
            'variant_unit_id' => $variantUnit?->id,
            'numerator' => $numerator,
            'denominator' => $denominator,
            'unit_conversion_factor' => $factor,
            'sku' => $variant->sku,
            'name' => $variant->product?->name ?? $variant->name,
            'name_bn' => $variant->product?->name_bn,
            'variant_name' => $variant->name,
            'product_type' => $variant->product?->product_type ?? 'loose',
            'category_id' => $variant->product?->category_id,
            'category_name' => $variant->product?->category?->name,
            'category_icon' => $variant->product?->category?->icon,
            'category_color' => $variant->product?->category?->color,
            'unit_short_name' => $unitShort,
            'base_unit_short_name' => $baseUnitShort,
            'allow_decimal' => $allowDecimal,
            'decimal_precision' => $decimalPrecision,
            'available_units' => $availableUnits,
            'image_path' => $variant->product?->image,
            'resolved_price' => $priceInfo['resolved_price'],
            'resolved_tier' => $priceInfo['resolved_tier'],
            'price_source' => $priceInfo['price_source'] ?? 'catalog',
            'price_status' => $priceInfo['status'],
            'pricing_policy_id' => $priceInfo['pricing_policy_id'] ?? null,
            'minimum_quantity' => $priceInfo['minimum_quantity'] ?? ($wholesaleRef['minimum_quantity'] ?? null),
            'retail_price' => $retailRef['resolved_price'] ?? null,
            'wholesale_price' => $wholesaleRef['resolved_price'] ?? null,
            'wholesale_minimum_quantity' => $wholesaleRef['minimum_quantity'] ?? null,
            'has_pending_approval' => (bool) ($priceInfo['has_pending_approval'] ?? false),
            'price_warnings' => $priceInfo['warnings'] ?? [],
            'available_quantity' => $eligibleInUnit,
            'eligible_quantity' => $eligibleInUnit,
            'eligible_base_quantity' => $eligibleBase,
            'restricted_quantity' => $restrictedBase,
            'on_hand_quantity' => $onHandBase,
            'stock_initialized' => $stock !== null,
            'availability_status' => $availabilityStatus,
            'can_sell' => $canSell,
        ];
    }
}
