<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;

class CustomerCreditValidationService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerCreditPolicyResolver $policyResolver,
    ) {}

    /**
     * Read-only credit validation for a proposed transaction.
     *
     * @return array<string, mixed>
     */
    public function validate(
        int $businessId,
        Customer $customer,
        string $proposedSaleAmount = '0',
        string $immediatePayment = '0',
        string $appliedAdvance = '0',
        ?Carbon $transactionDate = null,
    ): array {
        $transactionDate = ($transactionDate ?? now('Asia/Dhaka'))->copy()->timezone('Asia/Dhaka');
        $policy = $this->policyResolver->resolve($customer);
        $rejectionReasons = [];
        $warnings = [];

        $projection = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $isInitialized = (bool) ($projection?->is_initialized ?? false);

        $openObligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->get();

        $currentExposure = '0.000000';
        $overdueAmount = '0.000000';
        $overdueCount = 0;
        $earliestOverdueDate = null;
        $unknownDueCount = 0;

        $todayStr = $transactionDate->toDateString();
        $graceCutoffStr = $transactionDate->copy()->subDays($policy['grace_period_days'])->toDateString();

        foreach ($openObligations as $ob) {
            $currentExposure = bcadd($currentExposure, (string) $ob->remaining_amount, self::SCALE);
            if ($ob->due_date === null) {
                $unknownDueCount++;
                continue;
            }
            $dueStr = $ob->due_date->format('Y-m-d');
            $isOverdue = $policy['overdue_policy'] === 'block_after_grace'
                ? $dueStr < $graceCutoffStr
                : $dueStr < $todayStr;

            if ($isOverdue) {
                $overdueCount++;
                $overdueAmount = bcadd($overdueAmount, (string) $ob->remaining_amount, self::SCALE);
                if ($earliestOverdueDate === null || $dueStr < $earliestOverdueDate) {
                    $earliestOverdueDate = $dueStr;
                }
            }
        }

        $availableAdvance = (string) (CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['available', 'partially_used'])
            ->sum('remaining_amount') ?: '0.000000');

        $saleAmt = number_format((float) $proposedSaleAmount, self::SCALE, '.', '');
        $paidAmt = number_format((float) $immediatePayment, self::SCALE, '.', '');
        $advAmt = number_format((float) $appliedAdvance, self::SCALE, '.', '');

        if (bccomp($advAmt, $availableAdvance, self::SCALE) > 0) {
            $rejectionReasons[] = "Requested advance ({$advAmt} BDT) exceeds available advance ({$availableAdvance} BDT).";
        }

        $newRequestedCredit = bcsub(bcsub($saleAmt, $paidAmt, self::SCALE), $advAmt, self::SCALE);
        if (bccomp($newRequestedCredit, '0', self::SCALE) < 0) {
            $newRequestedCredit = '0.000000';
        }

        $projectedExposure = bcadd($currentExposure, $newRequestedCredit, self::SCALE);
        $limit = $policy['credit_limit'] ?? '0.000000';
        $unusedLimit = bccomp($limit, $currentExposure, self::SCALE) > 0
            ? bcsub($limit, $currentExposure, self::SCALE)
            : '0.000000';

        $overLimitAmount = bccomp($projectedExposure, $limit, self::SCALE) > 0
            ? bcsub($projectedExposure, $limit, self::SCALE)
            : '0.000000';

        $utilizationPercent = bccomp($limit, '0', self::SCALE) > 0
            ? (float) bcmul(bcdiv($currentExposure, $limit, 4), '100', 2)
            : 0.0;

        $requiresCredit = bccomp($newRequestedCredit, '0', self::SCALE) > 0;

        if ($requiresCredit) {
            if (! $isInitialized) {
                $rejectionReasons[] = 'Customer financial account is uninitialized (exposure unknown).';
            }

            if (! $policy['is_authorized']) {
                $rejectionReasons[] = $policy['explanation'];
            }

            if ($policy['is_authorized'] && bccomp($overLimitAmount, '0', self::SCALE) > 0) {
                $rejectionReasons[] = "Projected exposure ({$projectedExposure} BDT) exceeds credit limit ({$limit} BDT) by {$overLimitAmount} BDT.";
            }

            if ($overdueCount > 0) {
                if ($policy['overdue_policy'] === 'warn_only') {
                    $warnings[] = "Customer has {$overdueCount} overdue obligation(s) totaling {$overdueAmount} BDT.";
                } else {
                    $rejectionReasons[] = "Customer has {$overdueCount} overdue obligation(s) totaling {$overdueAmount} BDT.";
                }
            }
        }

        if ($policy['is_authorized'] && $utilizationPercent >= $policy['warning_threshold_percent']) {
            $warnings[] = "Credit utilization is {$utilizationPercent}% (threshold {$policy['warning_threshold_percent']}%).";
        }

        $effectiveDueDate = $requiresCredit && $policy['credit_period_days'] > 0
            ? $transactionDate->copy()->addDays($policy['credit_period_days'])->toDateString()
            : null;

        return [
            'approved' => count($rejectionReasons) === 0,
            'is_initialized' => $isInitialized,
            'authorization_status' => $policy['authorization_status'],
            'policy_source' => $policy['policy_source'],
            'credit_limit' => $limit,
            'current_exposure' => $currentExposure,
            'available_unused_limit' => $unusedLimit,
            'available_advance' => $availableAdvance,
            'new_requested_credit' => $newRequestedCredit,
            'projected_exposure' => $projectedExposure,
            'over_limit_amount' => $overLimitAmount,
            'utilization_percent' => $utilizationPercent,
            'overdue_count' => $overdueCount,
            'overdue_amount' => $overdueAmount,
            'earliest_overdue_date' => $earliestOverdueDate,
            'unknown_due_count' => $unknownDueCount,
            'effective_due_date' => $effectiveDueDate,
            'rejection_reasons' => $rejectionReasons,
            'warnings' => $warnings,
        ];
    }
}
