<?php

namespace Modules\Grocery\Services;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\SaleInvoiceNumberSetting;
use Modules\Grocery\Models\SaleInvoiceSequence;

class SalesInvoiceNumberingService
{
    public function getSettings(int $businessId, ?int $shopId = null): SaleInvoiceNumberSetting
    {
        if ($shopId !== null) {
            $shopSetting = SaleInvoiceNumberSetting::query()
                ->where('business_id', $businessId)
                ->where('shop_id', $shopId)
                ->first();
            if ($shopSetting) {
                return $shopSetting;
            }
        }

        $businessSetting = SaleInvoiceNumberSetting::query()
            ->where('business_id', $businessId)
            ->whereNull('shop_id')
            ->first();

        return $businessSetting ?? new SaleInvoiceNumberSetting([
            'business_id' => $businessId,
            'shop_id' => $shopId,
            'draft_prefix' => 'DFT',
            'invoice_prefix' => 'INV',
            'include_shop_code' => false,
            'include_year' => false,
            'sequence_padding' => 6,
            'scope' => 'business',
            'reset_yearly' => false,
        ]);
    }

    public function updateSettings(int $businessId, ?int $shopId, int $actorId, array $data): SaleInvoiceNumberSetting
    {
        return SaleInvoiceNumberSetting::updateOrCreate(
            ['business_id' => $businessId, 'shop_id' => $shopId],
            [
                'draft_prefix' => strtoupper(trim((string) ($data['draft_prefix'] ?? 'DFT'))),
                'invoice_prefix' => strtoupper(trim((string) ($data['invoice_prefix'] ?? 'INV'))),
                'include_shop_code' => (bool) ($data['include_shop_code'] ?? false),
                'include_year' => (bool) ($data['include_year'] ?? false),
                'sequence_padding' => max(4, min(10, (int) ($data['sequence_padding'] ?? 6))),
                'scope' => in_array($data['scope'] ?? 'business', ['business', 'shop'], true) ? $data['scope'] : 'business',
                'reset_yearly' => (bool) ($data['reset_yearly'] ?? false),
                'updated_by' => $actorId,
            ],
        );
    }

    public function nextDraftReference(int $businessId, ?Shop $shop = null): string
    {
        $setting = $this->getSettings($businessId, $shop?->id);
        $prefix = $setting->draft_prefix ?: 'DFT';

        return $this->allocateNextNumber(
            businessId: $businessId,
            shopId: 0,
            sequenceType: 'draft',
            sequenceYear: 0,
            prefixKey: $prefix,
            padding: (int) ($setting->sequence_padding ?: 6),
        );
    }

    public function nextFinalInvoiceNumber(int $businessId, ?Shop $shop = null, ?int $year = null): string
    {
        $setting = $this->getSettings($businessId, $shop?->id);
        $year ??= (int) now('Asia/Dhaka')->format('Y');

        $parts = [$setting->invoice_prefix ?: 'INV'];
        if ($setting->include_shop_code && $shop && ! empty($shop->code)) {
            $parts[] = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $shop->code) ?: 'SHP');
        }
        if ($setting->include_year) {
            $parts[] = (string) $year;
        }

        $prefixKey = implode('-', $parts);
        $scopeShopId = ($setting->scope === 'shop' && $shop) ? $shop->id : 0;
        $seqYear = $setting->reset_yearly ? $year : 0;

        return $this->allocateNextNumber(
            businessId: $businessId,
            shopId: $scopeShopId,
            sequenceType: 'final',
            sequenceYear: $seqYear,
            prefixKey: $prefixKey,
            padding: (int) ($setting->sequence_padding ?: 6),
        );
    }

    private function allocateNextNumber(
        int $businessId,
        int $shopId,
        string $sequenceType,
        int $sequenceYear,
        string $prefixKey,
        int $padding,
    ): string {
        return DB::transaction(function () use ($businessId, $shopId, $sequenceType, $sequenceYear, $prefixKey, $padding) {
            $seq = SaleInvoiceSequence::query()
                ->where('business_id', $businessId)
                ->where('shop_id', $shopId)
                ->where('sequence_type', $sequenceType)
                ->where('sequence_year', $sequenceYear)
                ->where('prefix_key', $prefixKey)
                ->lockForUpdate()
                ->first();

            if (! $seq) {
                try {
                    $seq = SaleInvoiceSequence::create([
                        'business_id' => $businessId,
                        'shop_id' => $shopId,
                        'sequence_type' => $sequenceType,
                        'sequence_year' => $sequenceYear,
                        'prefix_key' => $prefixKey,
                        'last_number' => 0,
                    ]);
                    $seq = SaleInvoiceSequence::query()->whereKey($seq->id)->lockForUpdate()->firstOrFail();
                } catch (QueryException) {
                    $seq = SaleInvoiceSequence::query()
                        ->where('business_id', $businessId)
                        ->where('shop_id', $shopId)
                        ->where('sequence_type', $sequenceType)
                        ->where('sequence_year', $sequenceYear)
                        ->where('prefix_key', $prefixKey)
                        ->lockForUpdate()
                        ->firstOrFail();
                }
            }

            $next = $seq->last_number + 1;
            $seq->update(['last_number' => $next]);

            return $prefixKey . '-' . str_pad((string) $next, $padding, '0', STR_PAD_LEFT);
        });
    }
}
