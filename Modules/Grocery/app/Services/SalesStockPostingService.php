<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Exceptions\Inventory\InventoryIdempotencyConflictException;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceStockAllocation;

class SalesStockPostingService
{
    public const SCALE = 6;

    public function __construct(
        protected SalesInventoryService $salesInventoryService,
        protected InventoryService $inventoryService,
        protected SalesStockAllocationService $stockAllocationService,
        protected SalesCostAllocationService $costAllocationService,
    ) {}

    /**
     * Atomically post inventory deduction, physical batch allocation, and COGS allocation
     * for a sales invoice inside one database transaction with bounded deadlock retry.
     *
     * Must be invoked inside or as the outer authoritative checkout transaction.
     *
     * @return array{
     *     status: string,
     *     idempotent_replay: bool,
     *     invoice: SaleInvoice,
     *     total_cogs: string,
     *     total_gross_profit: string
     * }
     */
    public function postInvoiceInventory(
        SaleInvoice $invoice,
        User $actor,
        string $idempotencyKey,
        string $batchStrategy = 'fefo',
    ): array {
        $attempts = 0;
        $maxAttempts = 3;

        while (true) {
            $attempts++;
            try {
                return DB::transaction(function () use ($invoice, $actor, $idempotencyKey, $batchStrategy) {
                    /** @var SaleInvoice $lockedInvoice */
                    $lockedInvoice = SaleInvoice::query()
                        ->where('business_id', $invoice->business_id)
                        ->whereKey($invoice->id)
                        ->lockForUpdate()
                        ->firstOrFail();

                    if ($lockedInvoice->document_status === 'cancelled_draft') {
                        throw new InvalidInventoryOperationException('Cannot post inventory for a cancelled draft invoice.');
                    }

                    // Check existing stock allocations for idempotency
                    $existingAlloc = SaleInvoiceStockAllocation::query()
                        ->where('business_id', $lockedInvoice->business_id)
                        ->where('sale_invoice_id', $lockedInvoice->id)
                        ->first();

                    if ($existingAlloc) {
                        $expectedPrefix = $idempotencyKey . ':line:';
                        if (str_starts_with((string) $existingAlloc->idempotency_key, $expectedPrefix)) {
                            return [
                                'status' => 'posted',
                                'idempotent_replay' => true,
                                'invoice' => $lockedInvoice->fresh(['lines', 'stockAllocations', 'batchAllocations', 'costAllocations']),
                                'total_cogs' => (string) ($lockedInvoice->total_cogs ?? '0.00'),
                                'total_gross_profit' => (string) ($lockedInvoice->total_gross_profit ?? '0.00'),
                            ];
                        }

                        throw new InventoryIdempotencyConflictException(
                            "Sales invoice {$lockedInvoice->draft_reference} already has posted stock deductions under a different idempotency key."
                        );
                    }

                    // Revalidate warehouse, conversions, cumulative demand, eligible non-expired stock, and valuation completeness under locks
                    $validation = $this->salesInventoryService->validateInvoiceForPosting($lockedInvoice, true);
                    $warehouse = $validation['warehouse'];
                    $lineDemands = $validation['line_demands'];

                    $lines = $lockedInvoice->lines()->get()->keyBy('id');
                    $groupId = (string) Str::uuid();
                    $commands = [];

                    foreach ($lines as $line) {
                        $demand = $lineDemands[$line->id];
                        $commands[] = new StockMovementCommand(
                            businessId: $lockedInvoice->business_id,
                            actorId: $actor->id,
                            variantId: $line->variant_id,
                            warehouseId: $warehouse->id,
                            movementType: StockMovementType::Sale,
                            quantity: $demand['sales_qty'],
                            unitId: $demand['unit']->id,
                            sourceType: 'sale_invoice',
                            sourceId: $lockedInvoice->id,
                            idempotencyKey: "{$idempotencyKey}:line:{$line->id}",
                            sourceLineId: $line->id,
                            movementGroupId: $groupId,
                            occurredAt: $lockedInvoice->invoice_date ?? now(),
                            notes: "Sale invoice {$lockedInvoice->draft_reference}",
                        );
                    }

                    // Execute deterministic-ordered outgoing stock movements & StockBalance deductions
                    $groupResult = $this->inventoryService->postMovementGroup($commands);
                    $resultsByLineId = [];
                    foreach ($groupResult['results'] as $res) {
                        $mov = $res['movement'];
                        $resultsByLineId[(int) $mov->source_line_id] = $res;
                    }

                    $totalCogs = '0.00';
                    $totalGrossProfit = '0.00';
                    $now = now();

                    foreach ($lines as $line) {
                        $res = $resultsByLineId[$line->id];
                        $movement = $res['movement'];
                        $demand = $lineDemands[$line->id];

                        SaleInvoiceStockAllocation::create([
                            'business_id' => $lockedInvoice->business_id,
                            'sale_invoice_id' => $lockedInvoice->id,
                            'sale_invoice_line_id' => $line->id,
                            'stock_movement_id' => $movement->id,
                            'warehouse_id' => $warehouse->id,
                            'variant_id' => $line->variant_id,
                            'unit_id' => $demand['unit']->id,
                            'base_unit_id' => $demand['variant']->base_unit_id,
                            'sales_quantity' => $demand['sales_qty'],
                            'base_quantity' => $demand['base_qty'],
                            'before_balance' => (string) $res['previous_balance'],
                            'after_balance' => (string) $res['new_balance'],
                            'idempotency_key' => "{$idempotencyKey}:line:{$line->id}",
                            'posted_at' => $now,
                        ]);

                        // Physical batch allocation (FEFO/FIFO)
                        $this->stockAllocationService->allocateAndDeductBatches(
                            $line,
                            $movement,
                            $demand['base_qty'],
                            $batchStrategy,
                        );

                        // Accounting cost allocation (MWA / FIFO)
                        $costRes = $this->costAllocationService->allocateForLine(
                            $line,
                            $movement,
                            $actor->id,
                            "sale-cost:{$idempotencyKey}:line:{$line->id}",
                        );

                        $totalCogs = bcadd($totalCogs, $costRes['allocated_cost_total'], 2);
                        $totalGrossProfit = bcadd($totalGrossProfit, $costRes['gross_profit'], 2);
                    }

                    $lockedInvoice->update([
                        'total_cogs' => $totalCogs,
                        'total_gross_profit' => $totalGrossProfit,
                        'stock_posted_at' => $now,
                    ]);

                    return [
                        'status' => 'posted',
                        'idempotent_replay' => false,
                        'invoice' => $lockedInvoice->fresh(['lines', 'stockAllocations', 'batchAllocations', 'costAllocations']),
                        'total_cogs' => $totalCogs,
                        'total_gross_profit' => $totalGrossProfit,
                    ];
                });
            } catch (QueryException $e) {
                $sqlState = $e->errorInfo[0] ?? null;
                $isDeadlock = in_array($sqlState, ['40001', '40P01'], true) || str_contains(strtolower($e->getMessage()), 'deadlock');
                if ($isDeadlock && $attempts < $maxAttempts) {
                    usleep(50000 * $attempts);
                    continue;
                }
                throw $e;
            }
        }
    }
}
