<?php

namespace Modules\Grocery\Services;

use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;
use Picqer\Barcode\BarcodeGeneratorPNG;

class DocumentPdfService
{
    /**
     * Generate raw PDF bytes and sanitized filename from a canonical document payload.
     *
     * @param  array<string, mixed>  $doc
     * @return array{bytes: string, filename: string}
     */
    public function generate(array $doc, string $paperSize = 'a4', string $language = 'bilingual', string $copyType = 'customer'): array
    {
        $settings = $doc['settings'] ?? [];
        $paperSize = in_array($paperSize, ['a4', '80mm', '58mm'], true) ? $paperSize : 'a4';
        $language = in_array($language, ['en', 'bn', 'bilingual'], true) ? $language : 'bilingual';
        $copyType = in_array($copyType, ['customer', 'office', 'both'], true) ? $copyType : 'customer';

        $mpdf = $this->createMpdf($paperSize, $settings);

        if (! empty($doc['watermark'])) {
            $mpdf->SetWatermarkText((string) $doc['watermark'], 0.12);
            $mpdf->showWatermarkText = true;
        }

        $barcodeImg = $this->generateBarcodeDataUri((string) ($doc['barcode_value'] ?? $doc['reference'] ?? 'DOC'));
        $qrImg = ! empty($settings['show_qr_code'])
            ? $this->generateQrDataUri((string) ($doc['qr_value'] ?? $doc['reference'] ?? 'DOC'))
            : null;

        $copies = $copyType === 'both' ? ['customer', 'office'] : [$copyType];
        $htmlChunks = [];
        foreach ($copies as $copy) {
            $htmlChunks[] = $this->renderHtml($doc, $paperSize, $language, $copy, $barcodeImg, $qrImg);
        }

        $mpdf->WriteHTML(implode('<pagebreak />', $htmlChunks));

        $bytes = $mpdf->Output('', 'S');
        $filename = $this->buildFilename($doc, $paperSize);

        return [
            'bytes' => $bytes,
            'filename' => $filename,
        ];
    }

    /**
     * @param  array<string, mixed>  $settings
     */
    protected function createMpdf(string $paperSize, array $settings): Mpdf
    {
        $defaultConfig = (new ConfigVariables())->getDefaults();
        $fontDirs = $defaultConfig['fontDir'];
        $defaultFontConfig = (new FontVariables())->getDefaults();
        $fontData = $defaultFontConfig['fontdata'];

        $groceryFontDir = module_path('Grocery', 'resources/fonts');
        $hasBengaliFont = is_file($groceryFontDir . DIRECTORY_SEPARATOR . 'NotoSansBengali-Regular.ttf');

        if ($hasBengaliFont) {
            $fontDirs[] = $groceryFontDir;
            $fontData['notosansbengali'] = [
                'R' => 'NotoSansBengali-Regular.ttf',
                'B' => is_file($groceryFontDir . DIRECTORY_SEPARATOR . 'NotoSansBengali-Bold.ttf')
                    ? 'NotoSansBengali-Bold.ttf'
                    : 'NotoSansBengali-Regular.ttf',
                'useOTL' => 0x00,
            ];
        }

        $tempDir = storage_path('app/mpdf-temp');
        if (! is_dir($tempDir)) {
            @mkdir($tempDir, 0755, true);
        }

        if ($paperSize === 'a4') {
            $format = 'A4';
            $mTop = (float) ($settings['a4_margin_top_mm'] ?? 10);
            $mRight = (float) ($settings['a4_margin_right_mm'] ?? 10);
            $mBottom = (float) ($settings['a4_margin_bottom_mm'] ?? 10);
            $mLeft = (float) ($settings['a4_margin_left_mm'] ?? 10);
        } elseif ($paperSize === '80mm') {
            $w = max(58.0, min(80.0, (float) ($settings['thermal_80_width_mm'] ?? 72.0)));
            $m = max(1.0, min(8.0, (float) ($settings['thermal_80_margin_mm'] ?? 3.0)));
            $format = [$w, 297];
            $mTop = $m;
            $mRight = $m;
            $mBottom = $m;
            $mLeft = $m;
        } else {
            $w = max(44.0, min(58.0, (float) ($settings['thermal_58_width_mm'] ?? 48.0)));
            $m = max(1.0, min(6.0, (float) ($settings['thermal_58_margin_mm'] ?? 2.0)));
            $format = [$w, 297];
            $mTop = $m;
            $mRight = $m;
            $mBottom = $m;
            $mLeft = $m;
        }

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => $format,
            'margin_top' => $mTop,
            'margin_right' => $mRight,
            'margin_bottom' => $mBottom,
            'margin_left' => $mLeft,
            'fontDir' => $fontDirs,
            'fontdata' => $fontData,
            'default_font' => $hasBengaliFont ? 'notosansbengali' : 'dejavusans',
            'tempDir' => $tempDir,
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
        ]);

        $mpdf->SetTitle('Document');
        $mpdf->SetAuthor('Grocery SaaS ERP');

        return $mpdf;
    }

    protected function generateBarcodeDataUri(string $code): string
    {
        $generator = new BarcodeGeneratorPNG();
        $png = $generator->getBarcode($code ?: 'DOC', $generator::TYPE_CODE_128, 2, 36);

        return 'data:image/png;base64,' . base64_encode($png);
    }

    protected function generateQrDataUri(string $value): string
    {
        $options = new QROptions([
            'outputType' => QRCode::OUTPUT_IMAGE_PNG,
            'eccLevel' => QRCode::ECC_M,
            'scale' => 3,
        ]);

        return (new QRCode($options))->render($value ?: 'DOC');
    }

    /**
     * @param  array<string, mixed>  $doc
     */
    protected function renderHtml(
        array $doc,
        string $paperSize,
        string $language,
        string $copyLabel,
        string $barcodeImg,
        ?string $qrImg,
    ): string {
        $s = $doc['settings'] ?? [];
        $accent = e((string) ($s['accent_color'] ?? '#4f46e5'));
        $isThermal = $paperSize !== 'a4';
        $fontSize = $paperSize === '58mm' ? '8px' : ($paperSize === '80mm' ? '9px' : '10.5px');

        $title = match ($language) {
            'bn' => $doc['title_bn'] ?? $doc['title_en'] ?? 'Document',
            'bilingual' => ($doc['title_en'] ?? 'Document') . ' / ' . ($doc['title_bn'] ?? ''),
            default => $doc['title_en'] ?? 'Document',
        };

        $bizName = match ($language) {
            'bn' => $s['business_name_bn'] ?: ($s['business_name_en'] ?? 'Grocery ERP'),
            'bilingual' => trim(($s['business_name_en'] ?? 'Grocery ERP') . ($s['business_name_bn'] ? ' · ' . $s['business_name_bn'] : '')),
            default => $s['business_name_en'] ?? 'Grocery ERP',
        };

        $copyText = $copyLabel === 'office'
            ? ($language === 'bn' ? 'অফিস কপি' : ($language === 'bilingual' ? 'Office Copy / অফিস কপি' : 'Office Copy'))
            : ($language === 'bn' ? 'গ্রাহক কপি' : ($language === 'bilingual' ? 'Customer Copy / গ্রাহক কপি' : 'Customer Copy'));

        $h = [];
        $h[] = "<style>
            body { font-family: notosansbengali, dejavusans, sans-serif; font-size: {$fontSize}; color: #111827; line-height: 1.35; }
            .mono { font-family: dejavusansmono, monospace; }
            .header { border-bottom: 1.5px solid {$accent}; padding-bottom: 6px; margin-bottom: 8px; }
            .title { font-size: " . ($isThermal ? '11px' : '15px') . "; font-weight: bold; color: {$accent}; }
            .muted { color: #4b5563; font-size: " . ($isThermal ? '7.5px' : '9px') . "; }
            table.items { width: 100%; border-collapse: collapse; margin: 6px 0; }
            table.items thead th { background: " . ($isThermal ? '#f3f4f6' : $accent) . '; color: ' . ($isThermal ? '#111827' : '#ffffff') . "; padding: 4px; text-align: left; font-size: " . ($isThermal ? '7.5px' : '9px') . "; }
            table.items tbody td { border-bottom: 1px solid #e5e7eb; padding: 3.5px 4px; vertical-align: top; }
            .right { text-align: right; }
            .summary { width: 100%; border-collapse: collapse; margin-top: 6px; }
            .summary td { padding: 2px 4px; }
            .total-row td { border-top: 1.5px solid #111827; font-weight: bold; font-size: " . ($isThermal ? '10px' : '12px') . "; padding-top: 4px; }
            .box { border: 1px solid #d1d5db; padding: 5px; margin-top: 6px; }
            .center { text-align: center; }
        </style>";

        $h[] = '<div class="header">';
        $h[] = '<div style="display:flex; justify-content:space-between;">';
        $h[] = '<div class="' . ($isThermal ? 'center' : '') . '">';
        $h[] = '<div style="font-weight:bold; font-size:' . ($isThermal ? '11px' : '14px') . ';">' . e($bizName) . '</div>';
        if (! empty($s['address_en'])) {
            $h[] = '<div class="muted">' . e((string) $s['address_en']) . '</div>';
        }
        if (! empty($s['phone'])) {
            $h[] = '<div class="muted">Tel: ' . e((string) $s['phone']) . (! empty($s['tax_registration_no']) ? ' | BIN/VAT: ' . e((string) $s['tax_registration_no']) : '') . '</div>';
        }
        $h[] = '</div>';
        $h[] = '<div class="' . ($isThermal ? 'center' : 'right') . '" style="margin-top:4px;">';
        $h[] = '<div class="title">' . e($title) . '</div>';
        $h[] = '<div class="muted">' . e($copyText) . '</div>';
        $h[] = '</div></div></div>';

        // Meta
        $h[] = '<table style="width:100%; margin-bottom:6px;"><tr>';
        $h[] = '<td><strong>Ref:</strong> <span class="mono">' . e((string) ($doc['reference'] ?? '')) . '</span><br/><strong>Date:</strong> ' . e((string) ($doc['document_date'] ?? '')) . '</td>';
        $h[] = '<td class="right"><strong>Customer:</strong> ' . e((string) ($doc['customer']['name'] ?? 'Walk-in')) . '<br/><strong>Cashier:</strong> ' . e((string) ($doc['cashier_name'] ?? 'System')) . '</td>';
        $h[] = '</tr></table>';

        // Lines
        $lines = $doc['lines'] ?? [];
        if (count($lines) > 0) {
            if ($isThermal) {
                $h[] = '<table class="items"><thead><tr><th>Item</th><th class="right">Qty × Rate</th><th class="right">Total</th></tr></thead><tbody>';
                foreach ($lines as $line) {
                    $name = e((string) ($line['name_en'] ?? 'Item'));
                    if ($language !== 'en' && ! empty($line['name_bn']) && ! empty($s['show_product_bangla_name'])) {
                        $name .= '<br/><span class="muted">' . e((string) $line['name_bn']) . '</span>';
                    }
                    $qtyRate = e((string) $line['quantity'] . ' ' . ($line['unit'] ?? '') . ' × ' . $line['unit_price']);
                    $h[] = "<tr><td>{$name}</td><td class=\"right mono\">{$qtyRate}</td><td class=\"right mono\">৳" . e((string) $line['line_total']) . '</td></tr>';
                }
                $h[] = '</tbody></table>';
            } else {
                $h[] = '<table class="items"><thead><tr><th>#</th><th>Product</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Disc.</th><th class="right">Tax</th><th class="right">Total</th></tr></thead><tbody>';
                foreach ($lines as $line) {
                    $name = e((string) ($line['name_en'] ?? 'Item'));
                    if ($language !== 'en' && ! empty($line['name_bn']) && ! empty($s['show_product_bangla_name'])) {
                        $name .= '<br/><span class="muted">' . e((string) $line['name_bn']) . '</span>';
                    }
                    $h[] = '<tr>'
                        . '<td>' . e((string) ($line['serial'] ?? '')) . '</td>'
                        . '<td>' . $name . '</td>'
                        . '<td class="right mono">' . e((string) ($line['quantity'] ?? '') . ' ' . ($line['unit'] ?? '')) . '</td>'
                        . '<td class="right mono">৳' . e((string) ($line['unit_price'] ?? '0.00')) . '</td>'
                        . '<td class="right mono">৳' . e((string) ($line['discount'] ?? '0.00')) . '</td>'
                        . '<td class="right mono">৳' . e((string) ($line['tax'] ?? '0.00')) . '</td>'
                        . '<td class="right mono"><strong>৳' . e((string) ($line['line_total'] ?? '0.00')) . '</strong></td>'
                        . '</tr>';
                }
                $h[] = '</tbody></table>';
            }
        }

        // Summary
        $sum = $doc['summary'] ?? [];
        $h[] = '<table class="summary">';
        if (isset($sum['gross_subtotal'])) {
            $h[] = '<tr><td>Subtotal</td><td class="right mono">৳' . e((string) $sum['gross_subtotal']) . '</td></tr>';
        }
        if (isset($sum['total_discount']) && (float) $sum['total_discount'] > 0) {
            $h[] = '<tr><td>Discount</td><td class="right mono">-৳' . e((string) $sum['total_discount']) . '</td></tr>';
        }
        if (isset($sum['total_tax']) && (float) $sum['total_tax'] > 0) {
            $h[] = '<tr><td>Tax / VAT</td><td class="right mono">৳' . e((string) $sum['total_tax']) . '</td></tr>';
        }
        $h[] = '<tr class="total-row"><td>' . ($language === 'bn' ? 'সর্বমোট' : 'Final Total') . '</td><td class="right mono">৳' . e((string) ($sum['final_total'] ?? '0.00')) . '</td></tr>';
        $h[] = '</table>';

        // Tenders
        if (! empty($doc['tenders'])) {
            $h[] = '<div class="box"><strong>Payments:</strong><br/>';
            foreach ($doc['tenders'] as $t) {
                $h[] = e((string) $t['method']) . ': <span class="mono">৳' . e((string) $t['amount']) . '</span> (' . e((string) $t['status']) . ')<br/>';
            }
            $h[] = '</div>';
        }

        // Settlement
        if (! empty($doc['settlement']) && ! empty($s['show_customer_account_summary']) && empty($doc['is_walk_in'])) {
            $st = $doc['settlement'];
            $h[] = '<div class="box"><strong>Customer Settlement Snapshot:</strong><br/>'
                . 'Prev Due: ৳' . e((string) $st['previous_gross_outstanding']) . ' | Prev Adv: ৳' . e((string) $st['previous_available_advance']) . '<br/>'
                . 'Money Received: ৳' . e((string) $st['total_actual_money_received']) . ' | New Invoice Due: ৳' . e((string) $st['new_invoice_due']) . '<br/>'
                . '<strong>Final Gross Due: ৳' . e((string) $st['final_gross_outstanding']) . ' | Rem. Adv: ৳' . e((string) $st['remaining_advance']) . '</strong>'
                . '</div>';
        }

        // Barcode & QR
        $h[] = '<div class="center" style="margin-top:8px;">';
        if (! empty($s['show_invoice_barcode'])) {
            $h[] = '<img src="' . $barcodeImg . '" style="height:28px;" /><br/><span class="mono muted">' . e((string) ($doc['barcode_value'] ?? '')) . '</span>';
        }
        if ($qrImg) {
            $h[] = '<div style="margin-top:4px;"><img src="' . $qrImg . '" style="height:54px; width:54px;" /></div>';
        }
        $thankYou = $language === 'bn' ? ($s['thank_you_message_bn'] ?? '') : ($s['thank_you_message'] ?? 'Thank you!');
        $h[] = '<div class="muted" style="margin-top:4px;">' . e((string) $thankYou) . '</div>';
        $h[] = '</div>';

        return implode("\n", $h);
    }

    /**
     * @param  array<string, mixed>  $doc
     */
    protected function buildFilename(array $doc, string $paperSize): string
    {
        $ref = preg_replace('/[^A-Za-z0-9\-_]/', '-', (string) ($doc['reference'] ?? 'DOCUMENT')) ?: 'DOCUMENT';
        $suffix = match ($doc['document_type'] ?? 'sales_invoice') {
            'sales_return' => 'Sales-Return',
            'sales_return_refund' => 'Refund-Receipt',
            'sales_payment' => 'Payment-Receipt',
            'customer_collection' => 'Collection-Receipt',
            'test_print' => 'Test-Print',
            default => $paperSize === 'a4' ? 'A4' : $paperSize,
        };

        return "{$ref}-{$suffix}.pdf";
    }
}
