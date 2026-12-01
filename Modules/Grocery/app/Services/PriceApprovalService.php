<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PriceHistory;
use Modules\Grocery\Models\VariantPrice;

class PriceApprovalService
{
    public function approve(PriceChangeRequest $requestRecord, int $reviewerId, ?string $reason = null): VariantPrice
    {
        return DB::transaction(function () use ($requestRecord, $reviewerId, $reason): VariantPrice {
            $locked = PriceChangeRequest::query()
                ->where('id', $requestRecord->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== 'pending') {
                throw new InvalidArgumentException('This price change request has already been processed.');
            }

            $existing = VariantPrice::query()
                ->forBusiness($locked->business_id)
                ->where('variant_id', $locked->variant_id)
                ->where('pricing_channel', $locked->pricing_channel)
                ->when(
                    $locked->variant_unit_id,
                    fn ($q) => $q->where('variant_unit_id', $locked->variant_unit_id),
                    fn ($q) => $q->whereNull('variant_unit_id')
                )
                ->where('status', CategoryStatus::Active->value)
                ->first();

            $previousPrice = $existing?->approved_selling_price;

            if ($existing) {
                $existing->update([
                    'status' => CategoryStatus::Inactive->value,
                    'effective_until' => now(),
                    'updated_by' => $reviewerId,
                ]);
            }

            $newPrice = VariantPrice::create([
                'business_id' => $locked->business_id,
                'variant_id' => $locked->variant_id,
                'variant_unit_id' => $locked->variant_unit_id,
                'pricing_channel' => $locked->pricing_channel,
                'pricing_policy_id' => $locked->pricing_policy_id,
                'approved_selling_price' => $locked->proposed_selling_price,
                'effective_from' => now(),
                'status' => CategoryStatus::Active->value,
                'approved_by' => $reviewerId,
                'approved_at' => now(),
                'created_by' => $reviewerId,
                'updated_by' => $reviewerId,
            ]);

            PriceHistory::create([
                'business_id' => $locked->business_id,
                'variant_id' => $locked->variant_id,
                'variant_unit_id' => $locked->variant_unit_id,
                'pricing_channel' => $locked->pricing_channel,
                'previous_price' => $previousPrice,
                'new_price' => $locked->proposed_selling_price,
                'cost_basis_snapshot' => $locked->cost_basis_snapshot,
                'pricing_method' => $locked->trigger_source,
                'effective_date' => now(),
                'reason' => $reason ?? 'Approved price change request',
                'changed_by' => $reviewerId,
                'created_at' => now(),
            ]);

            $locked->update([
                'status' => 'approved',
                'reviewed_by' => $reviewerId,
                'decision_reason' => $reason,
            ]);

            return $newPrice;
        });
    }

    public function reject(PriceChangeRequest $requestRecord, int $reviewerId, string $reason): PriceChangeRequest
    {
        return DB::transaction(function () use ($requestRecord, $reviewerId, $reason): PriceChangeRequest {
            $locked = PriceChangeRequest::query()
                ->where('id', $requestRecord->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== 'pending') {
                throw new InvalidArgumentException('This price change request has already been processed.');
            }

            $locked->update([
                'status' => 'rejected',
                'reviewed_by' => $reviewerId,
                'decision_reason' => $reason,
            ]);

            return $locked->fresh();
        });
    }
}
