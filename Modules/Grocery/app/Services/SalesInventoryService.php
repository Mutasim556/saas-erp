<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;

class SalesInventoryService
{
    public const SCALE = 6;

    public const RATIO_SCALE = 12;

    public function __construct(
        protected ProductTypeValidationService $typeValidation,
        protected UnitConversionService $conversionService,
        protected ExpiryTrackingService $expiryService,
    ) {}

    /**
     * Authoritatively validate warehouse ownership, unit conversions, cumulative demand,
     * eligible non-expired stock, backdating chronology, and valuation completeness.
     *
     * @return array{
     *     warehouse: Warehouse,
     *     business_today: string,
     *     variant_demands: array<int, array{variant: ProductVariant, required_base_qty: string, before_balance: string}>,
     *     line_demands: array<int, array{line_id: int, variant: ProductVariant, unit: Unit, sales_qty: string, base_qty: string}>
     * }
     */
    public function validateInvoiceForPosting(SaleInvoice $invoice, bool $lockBalances = false): array
    {
        if (! $invoice->warehouse_id) {
            throw new InvalidInventoryOperationException('A selling warehouse is required before posting sales inventory.');
        }

        $warehouse = Warehouse::query()
            ->where('business_id', $invoice->business_id)
            ->find($invoice->warehouse_id);

        if (! $warehouse) {
            throw new InvalidInventoryOperationException('Selected selling warehouse does not belong to this business.');
        }

        if ($invoice->shop_id && $warehouse->shop_id && (int) $warehouse->shop_id !== (int) $invoice->shop_id) {
            throw new InvalidInventoryOperationException('Selected warehouse does not belong to the invoice selling shop.');
        }

        $lines = $invoice->lines()->get();
        if ($lines->isEmpty()) {
            throw new InvalidInventoryOperationException('Cannot post inventory for an invoice with no product lines.');
        }

        $businessToday = $this->expiryService->getBusinessToday($invoice->business_id)->toDateString();
        $invoiceDate = $invoice->invoice_date
            ? Carbon::parse($invoice->invoice_date)->timezone('Asia/Dhaka')->toDateString()
            : $businessToday;

        if ($invoiceDate > $businessToday) {
            throw new InvalidInventoryOperationException('Future-dated sales invoice posting is not permitted.');
        }

        // Backdating chronology protection: reject if earlier than latest posted movement for any line variant
        $variantIds = $lines->pluck('variant_id')->unique()->values()->all();
        $latestMovementDate = StockMovement::query()
            ->where('business_id', $invoice->business_id)
            ->where('warehouse_id', $warehouse->id)
            ->whereIn('variant_id', $variantIds)
            ->max('occurred_at');

        if ($latestMovementDate) {
            $latestDhakaDate = Carbon::parse($latestMovementDate)->timezone('Asia/Dhaka')->toDateString();
            if ($invoiceDate < $latestDhakaDate) {
                throw new InvalidInventoryOperationException(
                    "Unsafe backdated sale ({$invoiceDate}) precedes latest stock movement ({$latestDhakaDate})."
                );
            }
        }

        // Deterministic variant order to avoid deadlocks when locking
        sort($variantIds);

        $variants = ProductVariant::query()
            ->where('business_id', $invoice->business_id)
            ->whereIn('id', $variantIds)
            ->with(['product', 'baseUnit'])
            ->get()
            ->keyBy('id');

        $lineDemands = [];
        $cumulativeByVariant = [];

        foreach ($lines as $line) {
            /** @var ProductVariant|null $variant */
            $variant = $variants->get($line->variant_id);
            if (! $variant || ! $variant->product) {
                throw new InvalidInventoryOperationException("Product variant #{$line->variant_id} no longer exists in this business.");
            }

            $unit = $line->variant_unit_id
                ? VariantUnit::query()->where('variant_id', $variant->id)->with('unit')->find($line->variant_unit_id)?->unit
                : $variant->baseUnit;

            if (! $unit) {
                $unit = $variant->baseUnit;
            }

            $validatedQty = $this->typeValidation->validateQuantity(
                $unit,
                $variant->product->product_type,
                (string) $line->quantity,
            );

            $num = (string) ($line->conversion_numerator ?: '1');
            $den = (string) ($line->conversion_denominator ?: '1');
            $baseQty = bcdiv(bcmul($validatedQty, $num, self::RATIO_SCALE), $den, self::SCALE);

            if (bccomp($baseQty, '0', self::SCALE) <= 0) {
                throw new InvalidInventoryOperationException("Converted base quantity for {$variant->name} must be positive.");
            }

            $lineDemands[$line->id] = [
                'line_id' => $line->id,
                'variant' => $variant,
                'unit' => $unit,
                'sales_qty' => $validatedQty,
                'base_qty' => $baseQty,
            ];

            $cumulativeByVariant[$variant->id] = bcadd(
                $cumulativeByVariant[$variant->id] ?? '0.000000',
                $baseQty,
                self::SCALE,
            );
        }

        $variantDemands = [];

        foreach ($variantIds as $variantId) {
            /** @var ProductVariant $variant */
            $variant = $variants->get($variantId);
            $requiredBaseQty = $cumulativeByVariant[$variantId] ?? '0.000000';

            $balanceQuery = StockBalance::query()
                ->where('business_id', $invoice->business_id)
                ->where('variant_id', $variantId)
                ->where('warehouse_id', $warehouse->id);

            if ($lockBalances) {
                $balanceQuery->lockForUpdate();
            }

            $balance = $balanceQuery->first();
            $onHand = $balance ? (string) $balance->quantity_on_hand : '0.000000';
            $reserved = $balance ? (string) $balance->reserved_quantity : '0.000000';
            $available = bcsub($onHand, $reserved, self::SCALE);

            if (bccomp($available, $requiredBaseQty, self::SCALE) < 0) {
                throw new InsufficientStockException(
                    "Insufficient stock for {$variant->name} in {$warehouse->name}: available {$available}, requested {$requiredBaseQty}."
                );
            }

            // If batch-tracked or batches exist, verify eligible non-expired batch stock
            $hasBatches = $variant->track_batches || $variant->track_expiry || BatchStockBalance::query()
                ->where('business_id', $invoice->business_id)
                ->where('variant_id', $variantId)
                ->where('warehouse_id', $warehouse->id)
                ->where('quantity_on_hand', '>', 0)
                ->exists();

            if ($hasBatches) {
                $eligibleBatchQty = (string) BatchStockBalance::query()
                    ->where('grocery_batch_stock_balances.business_id', $invoice->business_id)
                    ->where('grocery_batch_stock_balances.variant_id', $variantId)
                    ->where('grocery_batch_stock_balances.warehouse_id', $warehouse->id)
                    ->where('grocery_batch_stock_balances.quantity_on_hand', '>', 0)
                    ->join('grocery_batches', 'grocery_batches.id', '=', 'grocery_batch_stock_balances.batch_id')
                    ->where('grocery_batches.status', BatchStatus::Active->value)
                    ->where(function ($q) use ($businessToday) {
                        $q->whereNull('grocery_batches.expiry_date')
                            ->orWhereDate('grocery_batches.expiry_date', '>=', $businessToday);
                    })
                    ->sum('grocery_batch_stock_balances.quantity_on_hand');

                if (bccomp($eligibleBatchQty, $requiredBaseQty, self::SCALE) < 0) {
                    throw new InsufficientStockException(
                        "Insufficient eligible non-expired batch stock for {$variant->name} in {$warehouse->name}: eligible {$eligibleBatchQty}, requested {$requiredBaseQty}."
                    );
                }
            }

            // Verify valuation pool completeness (prevent unknown cost fabrication)
            $valQuery = InventoryValuationBalance::query()
                ->where('business_id', $invoice->business_id)
                ->where('variant_id', $variantId)
                ->where('warehouse_id', $warehouse->id);

            if ($lockBalances) {
                $valQuery->lockForUpdate();
            }

            $valBalance = $valQuery->first();
            if (! $valBalance) {
                throw new InvalidInventoryOperationException(
                    "Acquisition cost valuation is not initialized for {$variant->name} in {$warehouse->name}."
                );
            }

            if (bccomp((string) $valBalance->unresolved_cost_quantity, '0', self::SCALE) > 0) {
                throw new InvalidInventoryOperationException(
                    "Unresolved acquisition cost exists for {$variant->name} in {$warehouse->name}; cannot finalize COGS."
                );
            }

            if (bccomp((string) $valBalance->valued_quantity, $requiredBaseQty, self::SCALE) < 0) {
                throw new InvalidInventoryOperationException(
                    "Insufficient valued inventory for {$variant->name} in {$warehouse->name}: valued {$valBalance->valued_quantity}, requested {$requiredBaseQty}."
                );
            }

            $variantDemands[$variantId] = [
                'variant' => $variant,
                'required_base_qty' => $requiredBaseQty,
                'before_balance' => $onHand,
            ];
        }

        return [
            'warehouse' => $warehouse,
            'business_today' => $businessToday,
            'variant_demands' => $variantDemands,
            'line_demands' => $lineDemands,
        ];
    }
}
