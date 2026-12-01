<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerStatementService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerLedgerQueryService $ledgerService,
        protected CustomerCreditPolicyResolver $policyResolver,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getBusinessSummary(int $businessId): array
    {
        $projections = CustomerAccountProjection::query()->where('business_id', $businessId)->get();
        $totalCustomers = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->count();
        $initializedCount = $projections->where('is_initialized', true)->count();

        $grossReceivables = '0.000000';
        $availableAdvances = '0.000000';
        $customersWithDues = 0;

        foreach ($projections as $p) {
            $grossReceivables = bcadd($grossReceivables, (string) $p->gross_receivables, self::SCALE);
            $availableAdvances = bcadd($availableAdvances, (string) $p->available_advances, self::SCALE);
            if (bccomp((string) $p->gross_receivables, '0', self::SCALE) > 0) {
                $customersWithDues++;
            }
        }

        $openObligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->whereIn('status', ['open', 'partially_settled'])
            ->get();

        $aging = $this->ledgerService->calculateDueAging($openObligations, now('Asia/Dhaka'));

        return [
            'gross_receivables' => $grossReceivables,
            'available_advances' => $availableAdvances,
            'overdue_receivables' => $aging['overdue_total'],
            'customers_with_dues' => $customersWithDues,
            'uninitialized_accounts' => max(0, $totalCustomers - $initializedCount),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function generateCustomerStatement(
        int $businessId,
        Customer $customer,
        string $statementType = 'account_statement',
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $entryType = null,
    ): array {
        $ledger = $this->ledgerService->getLedger($businessId, $customer, $startDate, $endDate, $entryType, null, 500, 1);
        $creditPolicy = $this->policyResolver->resolve($customer);

        return [
            'statement_type' => $statementType,
            'generated_at' => now('Asia/Dhaka')->toIso8601String(),
            'start_date' => $startDate,
            'end_date' => $endDate ?? now('Asia/Dhaka')->toDateString(),
            'customer' => [
                'id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'name_bn' => $customer->name_bn,
                'group_name' => $customer->customerGroup?->name,
            ],
            'credit_policy' => $creditPolicy,
            'is_initialized' => $ledger['is_initialized'],
            'initialization_type' => $ledger['initialization_type'],
            'summary' => $ledger['summary'],
            'entries' => $ledger['all_filtered_entries'],
            'obligations' => $ledger['obligations'],
            'advances' => $ledger['advances'],
            'aging' => $ledger['aging'],
        ];
    }

    public function exportStatement(array $statement, string $format = 'csv'): StreamedResponse
    {
        $customer = $statement['customer'];
        $headers = ['Date', 'Reference', 'Type', 'Debit (BDT)', 'Credit (BDT)', 'Running Balance (BDT)', 'Notes'];
        $rows = array_map(fn (array $e) => [
            $e['effective_date'],
            $this->sanitizeFormula($e['reference_number']),
            $e['entry_type'],
            $e['debit_amount'],
            $e['credit_amount'],
            $e['running_balance'],
            $this->sanitizeFormula($e['notes'] ?? ''),
        ], $statement['entries']);

        if ($format === 'xlsx') {
            $spreadsheet = new Spreadsheet;
            $sheet = $spreadsheet->getActiveSheet();
            $sheet->setTitle('Statement');
            $sheet->fromArray(['Customer', "{$customer['customer_code']} - {$customer['name']}"], null, 'A1');
            $sheet->fromArray(['Opening Balance', $statement['summary']['opening_balance']], null, 'A2');
            $sheet->fromArray(['Closing Balance', $statement['summary']['closing_balance']], null, 'A3');
            $sheet->fromArray($headers, null, 'A5');

            foreach ($rows as $rowIdx => $row) {
                foreach ($row as $colIdx => $val) {
                    $sheet->setCellValueExplicit([$colIdx + 1, $rowIdx + 6], (string) $val, DataType::TYPE_STRING);
                }
            }

            return response()->streamDownload(function () use ($spreadsheet) {
                $writer = new Xlsx($spreadsheet);
                $writer->save('php://output');
            }, "customer-statement-{$customer['customer_code']}.xlsx", [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ]);
        }

        return response()->streamDownload(function () use ($statement, $customer, $headers, $rows) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Customer', "{$customer['customer_code']} - {$customer['name']}"]);
            fputcsv($handle, ['Opening Balance', $statement['summary']['opening_balance']]);
            fputcsv($handle, $headers);
            foreach ($rows as $row) {
                fputcsv($handle, $row);
            }
            fputcsv($handle, ['Closing Balance', $statement['summary']['closing_balance']]);
            fclose($handle);
        }, "customer-statement-{$customer['customer_code']}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function sanitizeFormula(?string $value): string
    {
        $text = (string) ($value ?? '');
        if ($text !== '' && in_array($text[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$text;
        }

        return $text;
    }
}
