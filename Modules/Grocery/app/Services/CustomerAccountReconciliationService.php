<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;

class CustomerAccountReconciliationService
{
    public const SCALE = 6;

    /**
     * Read-only reconciliation of entries, obligations, advances, and projections.
     *
     * @return array{
     *   is_reconciled: bool,
     *   entry_net_position: string,
     *   projection_net_position: string,
     *   obligation_remaining_total: string,
     *   advance_remaining_total: string,
     *   discrepancies: array<int, string>
     * }
     */
    public function reconcile(int $businessId, Customer $customer): array
    {
        $entries = CustomerAccountEntry::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->get(['signed_delta']);

        $entryNet = '0.000000';
        foreach ($entries as $e) {
            $entryNet = bcadd($entryNet, (string) $e->signed_delta, self::SCALE);
        }

        $projection = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $projectionNet = $projection?->net_position ?? '0.000000';

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->get(['remaining_amount']);

        $obligationTotal = '0.000000';
        foreach ($obligations as $ob) {
            $obligationTotal = bcadd($obligationTotal, (string) $ob->remaining_amount, self::SCALE);
        }

        $advances = CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['available', 'partially_used'])
            ->get(['remaining_amount']);

        $advanceTotal = '0.000000';
        foreach ($advances as $adv) {
            $advanceTotal = bcadd($advanceTotal, (string) $adv->remaining_amount, self::SCALE);
        }

        $discrepancies = [];
        if (bccomp($entryNet, $projectionNet, self::SCALE) !== 0) {
            $discrepancies[] = "Entry net ({$entryNet}) does not match projection net ({$projectionNet}).";
        }

        $expectedNetFromSubledgers = bcsub($obligationTotal, $advanceTotal, self::SCALE);
        if (bccomp($entryNet, $expectedNetFromSubledgers, self::SCALE) !== 0) {
            $discrepancies[] = "Entry net ({$entryNet}) does not match obligations minus advances ({$expectedNetFromSubledgers}).";
        }

        return [
            'is_reconciled' => count($discrepancies) === 0,
            'entry_net_position' => $entryNet,
            'projection_net_position' => $projectionNet,
            'obligation_remaining_total' => $obligationTotal,
            'advance_remaining_total' => $advanceTotal,
            'discrepancies' => $discrepancies,
        ];
    }
}
