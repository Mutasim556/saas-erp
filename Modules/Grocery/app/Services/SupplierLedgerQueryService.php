<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierPayment;

class SupplierLedgerQueryService
{
    public const SCALE = 6;

    public function __construct(
        protected SupplierPaymentService $paymentService
    ) {}

    /**
     * Build a complete, paginated, or filtered supplier ledger statement.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function getStatement(int $businessId, int $supplierId, array $filters = []): array
    {
        $supplier = Supplier::query()
            ->where('business_id', $businessId)
            ->findOrFail($supplierId);

        $fromDate = ! empty($filters['from_date']) ? (string) $filters['from_date'] : null;
        $toDate = ! empty($filters['to_date']) ? (string) $filters['to_date'] : null;
        $transactionType = ! empty($filters['transaction_type']) ? (string) $filters['transaction_type'] : null;
        $search = ! empty($filters['search']) ? strtolower(trim((string) $filters['search'])) : null;
        $perPage = max(1, min(100, (int) ($filters['per_page'] ?? 25)));
        $page = max(1, (int) ($filters['page'] ?? 1));

        $allMovements = $this->collectPostedMovements($businessId, $supplierId);

        $running = '0.000000';
        $broughtForward = '0.000000';
        $periodIncreases = '0.000000';
        $periodDecreases = '0.000000';
        $periodRows = [];

        foreach ($allMovements as $row) {
            $signed = $row['signed_amount'];
            $running = bcadd($running, $signed, self::SCALE);
            $row['running_balance'] = $running;

            $effDate = $row['effective_date'];

            if ($fromDate !== null && $effDate < $fromDate) {
                $broughtForward = bcadd($broughtForward, $signed, self::SCALE);
                continue;
            }

            if ($toDate !== null && $effDate > $toDate) {
                continue;
            }

            if (bccomp($signed, '0', self::SCALE) >= 0) {
                $periodIncreases = bcadd($periodIncreases, $signed, self::SCALE);
            } else {
                $periodDecreases = bcadd($periodDecreases, ltrim($signed, '-'), self::SCALE);
            }

            if ($transactionType !== null && $row['transaction_type'] !== $transactionType) {
                continue;
            }

            if ($search !== null && ! str_contains(strtolower($row['reference'] . ' ' . $row['description']), $search)) {
                continue;
            }

            $periodRows[] = $row;
        }

        $closingBalance = bcsub(
            bcadd($broughtForward, $periodIncreases, self::SCALE),
            $periodDecreases,
            self::SCALE
        );

        $totalRows = count($periodRows);
        $offset = ($page - 1) * $perPage;
        $paginatedRows = array_slice($periodRows, $offset, $perPage);

        return [
            'supplier' => [
                'id' => $supplier->id,
                'name' => $supplier->name,
                'supplier_code' => $supplier->supplier_code,
            ],
            'filters' => [
                'from_date' => $fromDate,
                'to_date' => $toDate,
                'transaction_type' => $transactionType,
                'search' => $search,
            ],
            'brought_forward_balance' => $broughtForward,
            'period_payable_increases' => $periodIncreases,
            'period_payable_decreases' => $periodDecreases,
            'closing_balance' => $closingBalance,
            'available_advance' => $this->paymentService->getAvailableAdvance($businessId, $supplierId),
            'transactions' => $paginatedRows,
            'pagination' => [
                'total' => $totalRows,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($totalRows / $perPage)),
            ],
        ];
    }

    /**
     * Collect all posted financial movements for a supplier in deterministic chronological order.
     *
     * @return array<int, array<string, mixed>>
     */
    public function collectPostedMovements(int $businessId, int $supplierId): array
    {
        $movements = [];

        $invoices = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->where('supplier_id', $supplierId)
            ->where('document_status', 'posted')
            ->with('items')
            ->get();

        foreach ($invoices as $inv) {
            $amount = $this->paymentService->getInvoiceObligation($inv);
            $effDate = $inv->invoice_date instanceof Carbon
                ? $inv->invoice_date->toDateString()
                : (string) $inv->invoice_date;

            $movements[] = [
                'effective_date' => $effDate,
                'posted_at' => $inv->posted_at?->toIso8601String() ?? $effDate . 'T00:00:00Z',
                'source_type' => 'purchase_invoice',
                'source_id' => $inv->id,
                'transaction_type' => 'purchase',
                'reference' => $inv->invoice_number,
                'description' => "Posted Purchase Invoice {$inv->invoice_number}",
                'payable_increase' => $amount,
                'payment_or_credit' => '0.000000',
                'signed_amount' => $amount,
            ];
        }

        $payments = SupplierPayment::query()
            ->where('business_id', $businessId)
            ->where('supplier_id', $supplierId)
            ->whereIn('status', ['posted', 'reversed'])
            ->get();

        foreach ($payments as $pay) {
            $effDate = $pay->payment_date instanceof Carbon
                ? $pay->payment_date->toDateString()
                : (string) $pay->payment_date;
            $amt = (string) $pay->total_payment_amount;

            $movements[] = [
                'effective_date' => $effDate,
                'posted_at' => $pay->posted_at?->toIso8601String() ?? $effDate . 'T00:00:00Z',
                'source_type' => 'supplier_payment',
                'source_id' => $pay->id,
                'transaction_type' => $pay->payment_purpose === 'advance' ? 'advance_payment' : 'payment',
                'reference' => $pay->payment_number,
                'description' => "Supplier Payment {$pay->payment_number}",
                'payable_increase' => '0.000000',
                'payment_or_credit' => $amt,
                'signed_amount' => '-' . ltrim($amt, '-'),
            ];

            if ($pay->status === 'reversed') {
                $revDate = $pay->reversed_at?->toDateString() ?? $effDate;
                $movements[] = [
                    'effective_date' => $revDate,
                    'posted_at' => $pay->reversed_at?->toIso8601String() ?? $revDate . 'T00:00:00Z',
                    'source_type' => 'supplier_payment_reversal',
                    'source_id' => $pay->id,
                    'transaction_type' => 'payment_reversal',
                    'reference' => "{$pay->payment_number}-REV",
                    'description' => "Reversal of {$pay->payment_number}: {$pay->reversal_reason}",
                    'payable_increase' => $amt,
                    'payment_or_credit' => '0.000000',
                    'signed_amount' => $amt,
                ];
            }
        }

        usort($movements, function (array $a, array $b) {
            return [$a['effective_date'], $a['posted_at'], $a['source_type'], $a['source_id']]
                <=> [$b['effective_date'], $b['posted_at'], $b['source_type'], $b['source_id']];
        });

        return $movements;
    }

    /**
     * Business-wide supplier financial summary keeping payable and debit positions separate.
     *
     * @return array<string, mixed>
     */
    public function getBusinessSummary(int $businessId): array
    {
        $suppliers = Supplier::query()
            ->where('business_id', $businessId)
            ->get();

        $totalPayablePositions = '0.000000';
        $totalDebitPositions = '0.000000';
        $payableSupplierCount = 0;
        $debitSupplierCount = 0;

        foreach ($suppliers as $supplier) {
            $stmt = $this->getStatement($businessId, $supplier->id);
            $closing = $stmt['closing_balance'];
            $cmp = bccomp($closing, '0', self::SCALE);

            if ($cmp > 0) {
                $totalPayablePositions = bcadd($totalPayablePositions, $closing, self::SCALE);
                $payableSupplierCount++;
            } elseif ($cmp < 0) {
                $totalDebitPositions = bcadd($totalDebitPositions, ltrim($closing, '-'), self::SCALE);
                $debitSupplierCount++;
            }
        }

        return [
            'payable_supplier_count' => $payableSupplierCount,
            'debit_supplier_count' => $debitSupplierCount,
            'total_payable_positions' => $totalPayablePositions,
            'total_debit_positions' => $totalDebitPositions,
        ];
    }
}
