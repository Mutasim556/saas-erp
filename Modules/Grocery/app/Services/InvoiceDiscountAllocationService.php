<?php

namespace Modules\Grocery\Services;

class InvoiceDiscountAllocationService
{
    public const SCALE = 6;
    public const MONEY_SCALE = 2;

    /**
     * Deterministically allocate an invoice-level discount across eligible net line amounts
     * using integer minor-unit (poisha) largest-remainder method with stable draft_line_id tie-breaking.
     *
     * @param  array<string, string>  $eligibleNetByLineId  Map of draft_line_id => net_before_invoice_discount (decimal string)
     * @return array{allocations: array<string, string>, total_allocated: string}
     */
    public function allocate(string $invoiceDiscountAmount, array $eligibleNetByLineId): array
    {
        $targetPoisha = $this->toPoisha($invoiceDiscountAmount);
        $allocations = [];

        foreach ($eligibleNetByLineId as $lineId => $val) {
            $allocations[(string) $lineId] = '0.00';
        }

        if ($targetPoisha <= 0 || empty($eligibleNetByLineId)) {
            return [
                'allocations' => $allocations,
                'total_allocated' => '0.00',
            ];
        }

        $eligiblePoisha = [];
        $totalEligiblePoisha = 0;

        foreach ($eligibleNetByLineId as $lineId => $netStr) {
            $p = $this->toPoisha($netStr);
            if ($p > 0) {
                $eligiblePoisha[(string) $lineId] = $p;
                $totalEligiblePoisha += $p;
            }
        }

        if ($totalEligiblePoisha <= 0) {
            return [
                'allocations' => $allocations,
                'total_allocated' => '0.00',
            ];
        }

        $cappedTarget = min($targetPoisha, $totalEligiblePoisha);
        $baseShares = [];
        $remainders = [];
        $allocatedSum = 0;

        foreach ($eligiblePoisha as $lineId => $lineNetPoisha) {
            $numerator = $cappedTarget * $lineNetPoisha;
            $floorShare = intdiv($numerator, $totalEligiblePoisha);
            $rem = $numerator % $totalEligiblePoisha;

            $baseShares[$lineId] = min($floorShare, $lineNetPoisha);
            $remainders[$lineId] = $rem;
            $allocatedSum += $baseShares[$lineId];
        }

        $remainingPoisha = $cappedTarget - $allocatedSum;

        if ($remainingPoisha > 0) {
            $lineIds = array_keys($eligiblePoisha);
            usort($lineIds, function (string $a, string $b) use ($remainders): int {
                $cmp = $remainders[$b] <=> $remainders[$a];
                if ($cmp !== 0) {
                    return $cmp;
                }

                // Deterministic tie-breaker: ascending stable draft_line_id
                return strcmp($a, $b);
            });

            foreach ($lineIds as $lineId) {
                if ($remainingPoisha <= 0) {
                    break;
                }
                if ($baseShares[$lineId] < $eligiblePoisha[$lineId]) {
                    $baseShares[$lineId]++;
                    $remainingPoisha--;
                }
            }
        }

        $finalSum = 0;
        foreach ($baseShares as $lineId => $sharePoisha) {
            $allocations[$lineId] = $this->fromPoisha($sharePoisha);
            $finalSum += $sharePoisha;
        }

        return [
            'allocations' => $allocations,
            'total_allocated' => $this->fromPoisha($finalSum),
        ];
    }

    public function toPoisha(string $amount): int
    {
        $normalized = number_format((float) $amount, 2, '.', '');

        return (int) bcmul($normalized, '100', 0);
    }

    public function fromPoisha(int $poisha): string
    {
        return bcdiv((string) $poisha, '100', self::MONEY_SCALE);
    }
}
