<?php

namespace Modules\Grocery\Services;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\SaleInvoiceSequence;

class SalesReturnNumberingService
{
    public function nextDraftReference(int $businessId): string
    {
        return $this->allocateNextNumber(
            businessId: $businessId,
            shopId: 0,
            sequenceType: 'sales_return_draft',
            sequenceYear: 0,
            prefixKey: 'SRD',
            padding: 6,
        );
    }

    public function nextReturnNumber(int $businessId, ?Shop $shop = null, bool $includeShopCode = false): string
    {
        $parts = ['SRT'];
        if ($includeShopCode && $shop && ! empty($shop->code)) {
            $parts[] = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $shop->code) ?: 'SHP');
        }
        $prefixKey = implode('-', $parts);

        return $this->allocateNextNumber(
            businessId: $businessId,
            shopId: $shop?->id ?? 0,
            sequenceType: 'sales_return_final',
            sequenceYear: 0,
            prefixKey: $prefixKey,
            padding: 6,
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
