<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\StockMovement;

class SalesCostAllocationService
{
    public const SCALE = 6;

    public function __construct(
        protected InventoryValuationService $valuationService,
    ) {}

    /**
     * Allocate authoritative outgoing inventory cost (MWA or FIFO) to a posted invoice line
     * and persist immutable SaleInvoiceCostAllocation records for COGS & future G064 returns.
     *
     * @return array{allocated_cost_total: string, gross_profit: string, allocations: array<int, SaleInvoiceCostAllocation>}
     */
    public function allocateForLine(
        SaleInvoiceLine $line,
        StockMovement $movement,
        int $actorId,
        string $idempotencyKey,
    ): array {
        $detailed = $this->valuationService->recordOutgoingDetailed(
            $movement,
            $actorId,
            $idempotencyKey,
        );

        $valMovement = $detailed['movement'];
        $method = $detailed['method'];
        $exactTotal = (string) $detailed['total_value_exact'];
        $lineAllocatedCost = $this->roundHalfUp2($exactTotal);
        $netSalesExclTax = $this->roundHalfUp2((string) $line->net_sales_amount);
        $lineGrossProfit = bcsub($netSalesExclTax, $lineAllocatedCost, 2);

        $layers = $detailed['layers'];
        $layerCount = count($layers);
        $created = [];
        $allocatedRunning = '0.00';
        $now = now();

        foreach ($layers as $idx => $layer) {
            $isLast = ($idx === $layerCount - 1);
            $layerExact = (string) $layer['value'];
            $layerRounded = $isLast
                ? bcsub($lineAllocatedCost, $allocatedRunning, 2)
                : $this->roundHalfUp2($layerExact);
            $allocatedRunning = bcadd($allocatedRunning, $layerRounded, 2);
            $residual = bcsub($layerExact, $layerRounded, self::SCALE);

            // Proportional net sales share for multi-layer FIFO reporting
            $layerNetSales = $layerCount === 1
                ? $netSalesExclTax
                : ($isLast
                    ? bcsub($netSalesExclTax, array_reduce($created, fn ($s, $a) => bcadd($s, (string) $a->net_sales_excluding_tax, 2), '0.00'), 2)
                    : $this->roundHalfUp2(
                        bccomp((string) $movement->base_quantity, '0', self::SCALE) > 0
                            ? bcmul($netSalesExclTax, bcdiv((string) $layer['quantity'], (string) $movement->base_quantity, 12), 6)
                            : '0.000000'
                    ));

            $layerGrossProfit = bcsub($layerNetSales, $layerRounded, 2);

            $created[] = SaleInvoiceCostAllocation::create([
                'business_id' => $movement->business_id,
                'sale_invoice_id' => $line->sale_invoice_id,
                'sale_invoice_line_id' => $line->id,
                'warehouse_id' => $movement->warehouse_id,
                'variant_id' => $movement->variant_id,
                'inventory_valuation_movement_id' => $valMovement->id,
                'inventory_cost_layer_id' => $layer['layer_id'],
                'valuation_method' => $method->value,
                'base_quantity' => (string) $layer['quantity'],
                'unit_cost' => (string) $layer['unit_cost'],
                'allocated_cost' => $layerRounded,
                'allocated_cost_exact' => $layerExact,
                'rounding_residual' => $residual,
                'net_sales_excluding_tax' => $layerNetSales,
                'gross_profit' => $layerGrossProfit,
                'posted_at' => $now,
            ]);
        }

        $line->update([
            'allocated_cost_total' => $lineAllocatedCost,
            'gross_profit' => $lineGrossProfit,
        ]);

        return [
            'allocated_cost_total' => $lineAllocatedCost,
            'gross_profit' => $lineGrossProfit,
            'allocations' => $created,
        ];
    }

    private function roundHalfUp2(string $value): string
    {
        if (bccomp($value, '0', 6) < 0) {
            return bcsub($value, '0.005000', 2);
        }

        return bcadd($value, '0.005000', 2);
    }
}
