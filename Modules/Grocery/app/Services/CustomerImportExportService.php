<?php

namespace Modules\Grocery\Services;

use App\Support\PhoneNormalizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\Customer;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerImportExportService
{
    public function __construct(
        protected CustomerService $customerService,
    ) {}

    public function downloadTemplate(): StreamedResponse
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Customers');

        $headers = [
            'customer_code',
            'name',
            'name_bn',
            'identity_type',
            'customer_type',
            'legal_organization_name',
            'primary_phone',
            'alternative_phone',
            'email',
            'primary_contact_person',
            'pricing_preference',
            'preferred_language',
            'district',
            'area',
            'address_line',
            'status',
        ];

        $sheet->fromArray($headers, null, 'A1');
        $sheet->setCellValueExplicit('A2', '', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('B2', 'Karim Traders', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('C2', 'করিম ট্রেডার্স', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('D2', 'organization', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('E2', 'wholesale', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('F2', 'Karim Traders Ltd.', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('G2', '01711000001', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('H2', '', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('I2', 'karim@example.com', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('J2', 'Md. Karim', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('K2', 'wholesale', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('L2', 'bn', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('M2', 'Dhaka', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('N2', 'Dhanmondi', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('O2', 'House 12, Road 4', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('P2', 'active', DataType::TYPE_STRING);

        return response()->streamDownload(function () use ($spreadsheet) {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, 'customer-import-template.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    public function export(int $businessId, string $format = 'csv'): StreamedResponse
    {
        $customers = Customer::query()
            ->where('business_id', $businessId)
            ->with(['preferredShop:id,name'])
            ->orderByDesc('is_walk_in')
            ->orderBy('customer_code')
            ->get();

        $headers = [
            'Customer Code',
            'Name',
            'Bangla Name',
            'Identity Type',
            'Customer Type',
            'Legal Organization Name',
            'Walk-in',
            'Primary Phone',
            'Email',
            'Preferred Shop',
            'Pricing Preference',
            'Language',
            'District',
            'Area',
            'Credit Requested',
            'Status',
        ];

        $rows = $customers->map(fn (Customer $c) => [
            $this->sanitizeFormula($c->customer_code),
            $this->sanitizeFormula($c->name),
            $this->sanitizeFormula($c->name_bn),
            $c->identity_type ?? 'individual',
            $c->customer_type,
            $this->sanitizeFormula($c->legal_organization_name),
            $c->is_walk_in ? 'Yes' : 'No',
            $this->sanitizeFormula($c->primary_phone),
            $this->sanitizeFormula($c->email),
            $this->sanitizeFormula($c->preferredShop?->name),
            $c->pricing_preference ?? 'retail',
            $c->preferred_language ?? 'en',
            $this->sanitizeFormula($c->district),
            $this->sanitizeFormula($c->area),
            $c->credit_eligibility_requested ? 'Yes' : 'No',
            $c->status,
        ])->all();

        if ($format === 'xlsx') {
            $spreadsheet = new Spreadsheet;
            $sheet = $spreadsheet->getActiveSheet();
            $sheet->setTitle('Customers');
            $sheet->fromArray($headers, null, 'A1');

            foreach ($rows as $rowIndex => $row) {
                foreach ($row as $colIndex => $val) {
                    $sheet->setCellValueExplicit([$colIndex + 1, $rowIndex + 2], (string) $val, DataType::TYPE_STRING);
                }
            }

            return response()->streamDownload(function () use ($spreadsheet) {
                $writer = new Xlsx($spreadsheet);
                $writer->save('php://output');
            }, 'customers-'.now()->toDateString().'.xlsx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ]);
        }

        return response()->streamDownload(function () use ($headers, $rows) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, $headers);
            foreach ($rows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        }, 'customers-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * @return array{
     *   dry_run: bool,
     *   mode: string,
     *   total_rows: int,
     *   valid_rows: int,
     *   created_count: int,
     *   updated_count: int,
     *   warnings: array<int, array{row: int, message: string}>,
     *   errors: array<int, array{row: int, message: string}>
     * }
     */
    public function import(int $businessId, int $actorId, UploadedFile $file, string $mode = 'create', bool $dryRun = false): array
    {
        $spreadsheet = IOFactory::load($file->getRealPath());
        $sheet = $spreadsheet->getActiveSheet();
        $rawRows = $sheet->toArray(null, true, true, false);

        if (count($rawRows) < 2) {
            return [
                'dry_run' => $dryRun,
                'mode' => $mode,
                'total_rows' => 0,
                'valid_rows' => 0,
                'created_count' => 0,
                'updated_count' => 0,
                'warnings' => [],
                'errors' => [['row' => 1, 'message' => 'The uploaded file contains no data rows.']],
            ];
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $rawRows[0]);
        $dataRows = array_slice($rawRows, 1);

        $errors = [];
        $warnings = [];
        $validRows = [];

        foreach ($dataRows as $idx => $raw) {
            $rowNumber = $idx + 2;
            $assoc = [];
            foreach ($header as $colIdx => $key) {
                if ($key !== '') {
                    $assoc[$key] = isset($raw[$colIdx]) ? trim((string) $raw[$colIdx]) : '';
                }
            }

            if (implode('', $assoc) === '') {
                continue;
            }

            $name = $assoc['name'] ?? '';
            if ($name === '') {
                $errors[] = ['row' => $rowNumber, 'message' => 'Customer name is required.'];
                continue;
            }

            $identityType = ($assoc['identity_type'] ?? '') ?: 'individual';
            if (! in_array($identityType, ['individual', 'organization'], true)) {
                $errors[] = ['row' => $rowNumber, 'message' => "Invalid identity_type '{$identityType}'."];
                continue;
            }

            $customerType = ($assoc['customer_type'] ?? '') ?: 'retail';
            if (! in_array($customerType, ['retail', 'wholesale', 'corporate', 'vip'], true)) {
                $errors[] = ['row' => $rowNumber, 'message' => "Invalid customer_type '{$customerType}'."];
                continue;
            }

            $pricing = ($assoc['pricing_preference'] ?? '') ?: 'retail';
            if (! in_array($pricing, ['retail', 'wholesale'], true)) {
                $errors[] = ['row' => $rowNumber, 'message' => "Invalid pricing_preference '{$pricing}'."];
                continue;
            }

            $language = ($assoc['preferred_language'] ?? '') ?: 'en';
            if (! in_array($language, ['en', 'bn'], true)) {
                $errors[] = ['row' => $rowNumber, 'message' => "Invalid preferred_language '{$language}'."];
                continue;
            }

            $status = ($assoc['status'] ?? '') ?: 'active';
            if (! in_array($status, ['active', 'inactive', 'archived'], true)) {
                $errors[] = ['row' => $rowNumber, 'message' => "Invalid status '{$status}'."];
                continue;
            }

            $phone = $assoc['primary_phone'] ?? '';
            if ($phone !== '') {
                $dups = $this->customerService->findDuplicatePhoneWarnings($businessId, $phone);
                if (! empty($dups)) {
                    $warnings[] = [
                        'row' => $rowNumber,
                        'message' => 'Duplicate phone matches: '.collect($dups)->pluck('customer_code')->implode(', '),
                    ];
                }
            }

            $code = $assoc['customer_code'] ?? '';
            if ($mode === 'update') {
                if ($code === '') {
                    $errors[] = ['row' => $rowNumber, 'message' => 'customer_code is required in update mode.'];
                    continue;
                }
                $existing = Customer::query()
                    ->where('business_id', $businessId)
                    ->where('customer_code', $code)
                    ->first();

                if (! $existing) {
                    $errors[] = ['row' => $rowNumber, 'message' => "Customer code '{$code}' not found in this business."];
                    continue;
                }
                $assoc['_existing'] = $existing;
            }

            $assoc['identity_type'] = $identityType;
            $assoc['customer_type'] = $customerType;
            $assoc['pricing_preference'] = $pricing;
            $assoc['preferred_language'] = $language;
            $assoc['status'] = $status;
            $validRows[] = $assoc;
        }

        $createdCount = 0;
        $updatedCount = 0;

        if (! $dryRun && count($errors) === 0) {
            DB::transaction(function () use ($businessId, $actorId, $mode, $validRows, &$createdCount, &$updatedCount) {
                foreach ($validRows as $row) {
                    $payload = [
                        'name' => $row['name'],
                        'name_bn' => ($row['name_bn'] ?? '') ?: null,
                        'identity_type' => $row['identity_type'],
                        'customer_type' => $row['customer_type'],
                        'legal_organization_name' => ($row['legal_organization_name'] ?? '') ?: null,
                        'primary_phone' => ($row['primary_phone'] ?? '') ?: null,
                        'alternative_phone' => ($row['alternative_phone'] ?? '') ?: null,
                        'email' => ($row['email'] ?? '') ?: null,
                        'primary_contact_person' => ($row['primary_contact_person'] ?? '') ?: null,
                        'pricing_preference' => $row['pricing_preference'],
                        'preferred_language' => $row['preferred_language'],
                        'district' => ($row['district'] ?? '') ?: null,
                        'area' => ($row['area'] ?? '') ?: null,
                        'address_line' => ($row['address_line'] ?? '') ?: null,
                        'status' => $row['status'],
                    ];

                    if ($mode === 'update' && isset($row['_existing'])) {
                        $this->customerService->updateCustomer($row['_existing'], $actorId, $payload);
                        $updatedCount++;
                    } else {
                        $this->customerService->createCustomer($businessId, $actorId, $payload);
                        $createdCount++;
                    }
                }
            });
        }

        return [
            'dry_run' => $dryRun,
            'mode' => $mode,
            'total_rows' => count($validRows) + count($errors),
            'valid_rows' => count($validRows),
            'created_count' => $createdCount,
            'updated_count' => $updatedCount,
            'warnings' => $warnings,
            'errors' => $errors,
        ];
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
