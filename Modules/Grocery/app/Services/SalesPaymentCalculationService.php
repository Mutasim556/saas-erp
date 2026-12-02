<?php

namespace Modules\Grocery\Services;

use Illuminate\Validation\ValidationException;

class SalesPaymentCalculationService
{
    /**
     * Authoritative integer-poisha calculation for mixed cash + electronic payments,
     * cash change (bounded to cash tendered), and electronic overpayment protection.
     *
     * @param  array<int, array{
     *     tender_key: string,
     *     method_type: string,
     *     tendered_amount: string|float|int,
     *     is_confirmed: bool
     * }>  $tenders
     * @return array{
     *     invoice_payable_amount: string,
     *     total_cash_tendered: string,
     *     total_electronic_entered: string,
     *     total_electronic_confirmed: string,
     *     total_confirmed_tendered: string,
     *     cash_change_amount: string,
     *     net_cash_retained: string,
     *     net_electronic_retained: string,
     *     net_total_retained: string,
     *     allocated_to_invoice_amount: string,
     *     electronic_excess_amount: string,
     *     remaining_unpaid_amount: string,
     *     has_pending_confirmation: bool,
     *     tender_breakdowns: array<string, array{tendered_amount: string, cash_change_amount: string, net_retained_amount: string}>
     * }
     */
    public function calculate(string $invoicePayable, array $tenders): array
    {
        $payablePoisha = $this->toPoisha($invoicePayable);
        if ($payablePoisha < 0) {
            throw ValidationException::withMessages(['invoice_payable' => 'Invoice payable cannot be negative.']);
        }

        $cashTenderedPoisha = 0;
        $electronicEnteredPoisha = 0;
        $electronicConfirmedPoisha = 0;
        $hasPending = false;

        $normalized = [];
        foreach ($tenders as $idx => $t) {
            $key = (string) ($t['tender_key'] ?? "t-{$idx}");
            $type = strtolower((string) ($t['method_type'] ?? 'cash'));
            $amtPoisha = $this->toPoisha((string) ($t['tendered_amount'] ?? '0'));
            if ($amtPoisha <= 0) {
                throw ValidationException::withMessages(["tenders.{$idx}.tendered_amount" => 'Tender amount must be greater than zero.']);
            }
            $isConfirmed = (bool) ($t['is_confirmed'] ?? false);

            if ($type === 'cash') {
                $cashTenderedPoisha += $amtPoisha;
            } else {
                $electronicEnteredPoisha += $amtPoisha;
                if ($isConfirmed) {
                    $electronicConfirmedPoisha += $amtPoisha;
                } else {
                    $hasPending = true;
                }
            }

            $normalized[] = [
                'tender_key' => $key,
                'method_type' => $type,
                'amount_poisha' => $amtPoisha,
                'is_confirmed' => $isConfirmed,
            ];
        }

        // Electronic payments are retained up to invoice payable; excess is NEVER returned as cash
        $netElectronicRetainedPoisha = min($electronicConfirmedPoisha, $payablePoisha);
        $electronicExcessPoisha = max(0, $electronicConfirmedPoisha - $payablePoisha);

        // Cash covers remaining payable after confirmed electronic payments; excess cash is change
        $remainingAfterElectronicPoisha = max(0, $payablePoisha - $netElectronicRetainedPoisha);
        $netCashRetainedPoisha = min($cashTenderedPoisha, $remainingAfterElectronicPoisha);
        $cashChangePoisha = max(0, $cashTenderedPoisha - $netCashRetainedPoisha);

        $netTotalRetainedPoisha = $netCashRetainedPoisha + $netElectronicRetainedPoisha;
        $allocatedToInvoicePoisha = min($payablePoisha, $netTotalRetainedPoisha);
        $remainingUnpaidPoisha = max(0, $payablePoisha - $allocatedToInvoicePoisha);
        $totalConfirmedTenderedPoisha = $cashTenderedPoisha + $electronicConfirmedPoisha;

        // Allocate cash_change_amount and net_retained_amount per tender row
        $breakdowns = [];
        $remainingChangeToAssign = $cashChangePoisha;
        $cashIndices = [];
        foreach ($normalized as $i => $row) {
            if ($row['method_type'] === 'cash') {
                $cashIndices[] = $i;
            }
        }

        $cashChangeByIdx = [];
        foreach (array_reverse($cashIndices) as $ci) {
            $amt = $normalized[$ci]['amount_poisha'];
            $changeHere = min($amt, $remainingChangeToAssign);
            $cashChangeByIdx[$ci] = $changeHere;
            $remainingChangeToAssign -= $changeHere;
        }

        $remainingElectronicCap = $netElectronicRetainedPoisha;
        foreach ($normalized as $i => $row) {
            if ($row['method_type'] === 'cash') {
                $chg = $cashChangeByIdx[$i] ?? 0;
                $net = $row['amount_poisha'] - $chg;
                $breakdowns[$row['tender_key']] = [
                    'tendered_amount' => $this->fromPoisha($row['amount_poisha']),
                    'cash_change_amount' => $this->fromPoisha($chg),
                    'net_retained_amount' => $this->fromPoisha($net),
                ];
            } else {
                $net = 0;
                if ($row['is_confirmed'] && $remainingElectronicCap > 0) {
                    $net = min($row['amount_poisha'], $remainingElectronicCap);
                    $remainingElectronicCap -= $net;
                }
                $breakdowns[$row['tender_key']] = [
                    'tendered_amount' => $this->fromPoisha($row['amount_poisha']),
                    'cash_change_amount' => '0.00',
                    'net_retained_amount' => $this->fromPoisha($net),
                ];
            }
        }

        return [
            'invoice_payable_amount' => $this->fromPoisha($payablePoisha),
            'total_cash_tendered' => $this->fromPoisha($cashTenderedPoisha),
            'total_electronic_entered' => $this->fromPoisha($electronicEnteredPoisha),
            'total_electronic_confirmed' => $this->fromPoisha($electronicConfirmedPoisha),
            'total_confirmed_tendered' => $this->fromPoisha($totalConfirmedTenderedPoisha),
            'cash_change_amount' => $this->fromPoisha($cashChangePoisha),
            'net_cash_retained' => $this->fromPoisha($netCashRetainedPoisha),
            'net_electronic_retained' => $this->fromPoisha($netElectronicRetainedPoisha),
            'net_total_retained' => $this->fromPoisha($netTotalRetainedPoisha),
            'allocated_to_invoice_amount' => $this->fromPoisha($allocatedToInvoicePoisha),
            'electronic_excess_amount' => $this->fromPoisha($electronicExcessPoisha),
            'remaining_unpaid_amount' => $this->fromPoisha($remainingUnpaidPoisha),
            'has_pending_confirmation' => $hasPending,
            'tender_breakdowns' => $breakdowns,
        ];
    }

    private function toPoisha(string $amount): int
    {
        $clean = trim($amount);
        if ($clean === '' || ! is_numeric($clean)) {
            return 0;
        }

        return (int) round(((float) $clean) * 100);
    }

    private function fromPoisha(int $poisha): string
    {
        return number_format($poisha / 100, 2, '.', '');
    }
}
