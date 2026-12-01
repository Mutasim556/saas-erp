<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\Product;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Csv;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class ProductExportService
{
    public function sanitizeFormula(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str !== '' && preg_match('/^[=+\-@\t\r]/', $str)) {
            return "'".$str;
        }

        return $str;
    }

    public function buildSpreadsheet(int $businessId): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Products');

        $headers = [
            'product_code',
            'name',
            'name_bn',
            'product_type',
            'product_structure',
            'category_code',
            'brand_name',
            'base_unit_code',
            'sku',
            'status',
        ];

        foreach ($headers as $colIdx => $header) {
            $col = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($colIdx + 1);
            $sheet->setCellValue("{$col}1", $header);
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $sheet->freezePane('A2');
        $sheet->setAutoFilter('A1:J1');

        $products = Product::query()
            ->forBusiness($businessId)
            ->with(['category', 'brand', 'baseUnit', 'defaultVariant'])
            ->orderBy('id')
            ->get();

        $rowNum = 2;
        foreach ($products as $p) {
            $sheet->setCellValueExplicit("A{$rowNum}", $this->sanitizeFormula($p->code), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("B{$rowNum}", $this->sanitizeFormula($p->name), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("C{$rowNum}", $this->sanitizeFormula($p->name_bn), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("D{$rowNum}", $p->product_type->value, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("E{$rowNum}", $p->product_structure?->value ?? 'simple', DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("F{$rowNum}", $this->sanitizeFormula($p->category?->code), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("G{$rowNum}", $this->sanitizeFormula($p->brand?->name), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("H{$rowNum}", $this->sanitizeFormula($p->baseUnit?->short_name), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("I{$rowNum}", $this->sanitizeFormula($p->defaultVariant?->sku), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("J{$rowNum}", $p->status->value, DataType::TYPE_STRING);
            $rowNum++;
        }

        return $spreadsheet;
    }

    public function buildTemplateSpreadsheet(): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Products');

        $headers = ['product_code', 'name', 'name_bn', 'product_type', 'category_code', 'brand_name', 'base_unit_code', 'sku', 'status'];
        foreach ($headers as $colIdx => $header) {
            $col = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($colIdx + 1);
            $sheet->setCellValue("{$col}1", $header);
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $sheet->freezePane('A2');

        return $spreadsheet;
    }

    public function writeToTempFile(Spreadsheet $spreadsheet, string $format = 'xlsx'): string
    {
        $tmp = tempnam(sys_get_temp_dir(), 'gexp_');
        if ($format === 'csv') {
            $writer = new Csv($spreadsheet);
            $writer->setUseBOM(true);
            $writer->save($tmp);
        } else {
            $writer = new Xlsx($spreadsheet);
            $writer->save($tmp);
        }

        return $tmp;
    }
}
