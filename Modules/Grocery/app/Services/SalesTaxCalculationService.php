<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\ProductVariant;

class SalesTaxCalculationService
{
    public const SCALE = 6;
    public const MONEY_SCALE = 2;

    public function __construct(
        protected TaxProfileService $profileService,
        protected TaxResolutionService $resolutionService,
    ) {}

    /**
     * Calculate line-level and invoice-level VAT/Tax after G058 discounts.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @param  array<int, ProductVariant>  $variantsById
     * @return array<string, mixed>
     */
    public function evaluateCartTax(
        int $businessId,
        ?Shop $shop,
        array $lines,
        array $variantsById = [],
        ?Carbon $asOf = null,
    ): array {
        $asOf ??= now();
        $setting = $this->profileService->getSettings($businessId, $shop?->id);

        $includedTaxTotal = '0.00';
        $additionalTaxTotal = '0.00';
        $totalTax = '0.00';
        $netSalesExcludingTax = '0.00';
        $finalPayableTotal = '0.00';
        $exemptSales = '0.00';
        $zeroRatedSales = '0.00';
        $outsideScopeSales = '0.00';
        $unresolvedCount = 0;
        $hasTaxErrors = false;

        $breakdownMap = [];
        $processedLines = [];

        foreach ($lines as $line) {
            $variantId = (int) ($line['variant_id'] ?? 0);
            /** @var ProductVariant|null $variant */
            $variant = $variantsById[$variantId]
                ?? ProductVariant::query()->where('business_id', $businessId)->with('product.category')->find($variantId);

            $resolved = $variant
                ? $this->resolutionService->resolveForVariant($businessId, $variant, $shop?->id, $asOf, $setting)
                : [
                    'status' => 'unresolved',
                    'source' => 'unresolved',
                    'tax_profile_id' => null,
                    'tax_rate_version_id' => null,
                    'profile_code' => null,
                    'profile_name' => 'Unconfigured',
                    'classification' => 'unresolved',
                    'component_name' => 'VAT',
                    'calculation_method' => 'percentage',
                    'inclusion_mode' => $setting->default_inclusion_mode ?? 'exclusive',
                    'rate' => '0.0000',
                    'fixed_amount' => null,
                    'official_reference' => null,
                    'requires_compliance_review' => true,
                ];

            $taxableConsideration = (string) ($line['final_line_amount'] ?? $line['net_before_invoice_discount'] ?? '0.00');
            $qty = (string) ($line['quantity'] ?? '0');

            $includedTax = '0.00';
            $additionalTax = '0.00';
            $netSales = $this->roundMoney($taxableConsideration);
            $finalPayable = $this->roundMoney($taxableConsideration);
            $taxStatus = $resolved['status'];

            if ($resolved['status'] === 'unresolved') {
                $unresolvedCount++;
                if ($setting->require_tax_configured_for_sale) {
                    $hasTaxErrors = true;
                    if (($line['validation_status'] ?? 'valid') === 'valid') {
                        $line['validation_status'] = 'tax_unresolved';
                        $line['validation_message'] = 'Mandatory tax configuration is missing or unresolved for this product.';
                    }
                }
            } else {
                // Stale tax rate detection if draft line previously stored a different rate/version
                if (
                    ! empty($line['previous_tax_rate_version_id'])
                    && (int) $line['previous_tax_rate_version_id'] !== (int) $resolved['tax_rate_version_id']
                ) {
                    $hasTaxErrors = true;
                    if (($line['validation_status'] ?? 'valid') === 'valid') {
                        $line['validation_status'] = 'tax_rate_changed';
                        $line['validation_message'] = "Tax rate version changed to {$resolved['rate']}% ({$resolved['profile_name']}). Review totals.";
                    }
                }

                $classification = $resolved['classification'];
                $rate = (string) $resolved['rate'];
                $inclusion = $resolved['inclusion_mode'];
                $method = $resolved['calculation_method'];

                if (in_array($classification, ['zero_rated', 'exempt', 'outside_scope'], true)) {
                    if ($classification === 'exempt') {
                        $exemptSales = bcadd($exemptSales, $netSales, self::MONEY_SCALE);
                    } elseif ($classification === 'zero_rated') {
                        $zeroRatedSales = bcadd($zeroRatedSales, $netSales, self::MONEY_SCALE);
                    } else {
                        $outsideScopeSales = bcadd($outsideScopeSales, $netSales, self::MONEY_SCALE);
                    }
                } elseif ($method === 'fixed_amount' && $resolved['fixed_amount'] !== null) {
                    $rawFixed = bcmul((string) $resolved['fixed_amount'], $qty, self::SCALE);
                    $calcFixed = $this->roundMoney($rawFixed);
                    if ($inclusion === 'inclusive') {
                        $includedTax = bccomp($calcFixed, $taxableConsideration, self::MONEY_SCALE) <= 0
                            ? $calcFixed
                            : $this->roundMoney($taxableConsideration);
                        $netSales = bcsub($this->roundMoney($taxableConsideration), $includedTax, self::MONEY_SCALE);
                        $finalPayable = $this->roundMoney($taxableConsideration);
                    } else {
                        $additionalTax = $calcFixed;
                        $netSales = $this->roundMoney($taxableConsideration);
                        $finalPayable = bcadd($netSales, $additionalTax, self::MONEY_SCALE);
                    }
                } else {
                    // Standard / Reduced percentage tax
                    if (bccomp($rate, '0', 4) > 0) {
                        if ($inclusion === 'inclusive') {
                            // Tax = Inclusive * Rate / (100 + Rate)
                            $divisor = bcadd('100', $rate, self::SCALE);
                            $rawTax = bcdiv(bcmul($taxableConsideration, $rate, self::SCALE), $divisor, self::SCALE);
                            $includedTax = $this->roundMoney($rawTax);
                            $netSales = bcsub($this->roundMoney($taxableConsideration), $includedTax, self::MONEY_SCALE);
                            $finalPayable = $this->roundMoney($taxableConsideration);
                        } else {
                            // Tax = Exclusive * Rate / 100
                            $rawTax = bcdiv(bcmul($taxableConsideration, $rate, self::SCALE), '100', self::SCALE);
                            $additionalTax = $this->roundMoney($rawTax);
                            $netSales = $this->roundMoney($taxableConsideration);
                            $finalPayable = bcadd($netSales, $additionalTax, self::MONEY_SCALE);
                        }
                    }
                }
            }

            $includedTaxTotal = bcadd($includedTaxTotal, $includedTax, self::MONEY_SCALE);
            $additionalTaxTotal = bcadd($additionalTaxTotal, $additionalTax, self::MONEY_SCALE);
            $netSalesExcludingTax = bcadd($netSalesExcludingTax, $netSales, self::MONEY_SCALE);
            $finalPayableTotal = bcadd($finalPayableTotal, $finalPayable, self::MONEY_SCALE);

            $groupKey = ($resolved['tax_profile_id'] ?? 'unresolved') . ':' . $resolved['classification'] . ':' . $resolved['inclusion_mode'];
            if (! isset($breakdownMap[$groupKey])) {
                $breakdownMap[$groupKey] = [
                    'tax_profile_id' => $resolved['tax_profile_id'],
                    'tax_rate_version_id' => $resolved['tax_rate_version_id'],
                    'profile_code' => $resolved['profile_code'],
                    'profile_name' => $resolved['profile_name'],
                    'classification' => $resolved['classification'],
                    'component_name' => $resolved['component_name'],
                    'inclusion_mode' => $resolved['inclusion_mode'],
                    'rate' => $resolved['rate'],
                    'taxable_net_sales' => '0.00',
                    'included_tax' => '0.00',
                    'additional_tax' => '0.00',
                    'total_tax' => '0.00',
                    'payable_total' => '0.00',
                ];
            }

            $breakdownMap[$groupKey]['taxable_net_sales'] = bcadd($breakdownMap[$groupKey]['taxable_net_sales'], $netSales, self::MONEY_SCALE);
            $breakdownMap[$groupKey]['included_tax'] = bcadd($breakdownMap[$groupKey]['included_tax'], $includedTax, self::MONEY_SCALE);
            $breakdownMap[$groupKey]['additional_tax'] = bcadd($breakdownMap[$groupKey]['additional_tax'], $additionalTax, self::MONEY_SCALE);
            $breakdownMap[$groupKey]['total_tax'] = bcadd($breakdownMap[$groupKey]['included_tax'], $breakdownMap[$groupKey]['additional_tax'], self::MONEY_SCALE);
            $breakdownMap[$groupKey]['payable_total'] = bcadd($breakdownMap[$groupKey]['payable_total'], $finalPayable, self::MONEY_SCALE);

            $snapshot = [
                'tax_profile_id' => $resolved['tax_profile_id'],
                'tax_rate_version_id' => $resolved['tax_rate_version_id'],
                'profile_code' => $resolved['profile_code'],
                'profile_name' => $resolved['profile_name'],
                'classification' => $resolved['classification'],
                'component_name' => $resolved['component_name'],
                'calculation_method' => $resolved['calculation_method'],
                'inclusion_mode' => $resolved['inclusion_mode'],
                'rate' => $resolved['rate'],
                'gross_line_amount' => $line['gross_line_amount'] ?? '0.00',
                'line_discount_amount' => $line['line_discount_amount'] ?? '0.00',
                'allocated_invoice_discount' => $line['allocated_invoice_discount'] ?? '0.00',
                'taxable_base' => $this->roundMoney($taxableConsideration),
                'included_tax_amount' => $includedTax,
                'additional_tax_amount' => $additionalTax,
                'net_sales_amount' => $netSales,
                'final_payable_amount' => $finalPayable,
                'official_reference' => $resolved['official_reference'],
            ];

            $processedLines[] = [
                ...$line,
                'tax_profile_id' => $resolved['tax_profile_id'],
                'tax_rate_version_id' => $resolved['tax_rate_version_id'],
                'tax_profile_name' => $resolved['profile_name'],
                'tax_classification' => $resolved['classification'],
                'tax_inclusion_mode' => $resolved['inclusion_mode'],
                'tax_rate' => $resolved['rate'],
                'taxable_base' => $this->roundMoney($taxableConsideration),
                'included_tax_amount' => $includedTax,
                'additional_tax_amount' => $additionalTax,
                'net_sales_amount' => $netSales,
                'final_payable_amount' => $finalPayable,
                'tax_status' => $taxStatus,
                'tax_snapshot_json' => $snapshot,
            ];
        }

        $totalTax = bcadd($includedTaxTotal, $additionalTaxTotal, self::MONEY_SCALE);

        return [
            'items' => $processedLines,
            'included_tax_total' => $includedTaxTotal,
            'additional_tax_total' => $additionalTaxTotal,
            'total_tax' => $totalTax,
            'net_sales_excluding_tax' => $netSalesExcludingTax,
            'exempt_sales' => $exemptSales,
            'zero_rated_sales' => $zeroRatedSales,
            'outside_scope_sales' => $outsideScopeSales,
            'final_payable_total' => $finalPayableTotal,
            'unresolved_tax_count' => $unresolvedCount,
            'has_tax_errors' => $hasTaxErrors,
            'breakdown_by_profile' => array_values($breakdownMap),
        ];
    }

    public function roundMoney(string $value): string
    {
        $scaled = bcadd($value, '0', self::SCALE);
        $sign = bccomp($scaled, '0', self::SCALE) < 0 ? '-1' : '1';
        $abs = ltrim($scaled, '-');
        $shifted = bcmul($abs, '100', self::SCALE);
        $parts = explode('.', $shifted);
        $whole = (int) $parts[0];
        $frac = isset($parts[1]) ? ('0.' . $parts[1]) : '0';

        if (bccomp($frac, '0.5', self::SCALE) >= 0) {
            $whole++;
        }

        $res = bcdiv((string) $whole, '100', self::MONEY_SCALE);

        return $sign === '-1' && $whole > 0 ? ('-' . $res) : $res;
    }
}
