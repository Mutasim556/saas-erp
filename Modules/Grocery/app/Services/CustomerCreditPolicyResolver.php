<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\BusinessCreditSetting;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerGroupCreditPolicy;

class CustomerCreditPolicyResolver
{
    /**
     * Resolve effective credit policy for a customer.
     *
     * @return array{
     *   authorization_status: string,
     *   is_authorized: bool,
     *   credit_limit: string|null,
     *   credit_period_days: int,
     *   warning_threshold_percent: int,
     *   overdue_policy: string,
     *   grace_period_days: int,
     *   policy_source: string,
     *   policy_version: int,
     *   explanation: string
     * }
     */
    public function resolve(Customer $customer): array
    {
        if ($customer->is_walk_in) {
            return [
                'authorization_status' => 'revoked',
                'is_authorized' => false,
                'credit_limit' => '0.000000',
                'credit_period_days' => 0,
                'warning_threshold_percent' => 80,
                'overdue_policy' => 'block',
                'grace_period_days' => 0,
                'policy_source' => 'walk_in_protection',
                'policy_version' => 1,
                'explanation' => 'Walk-in customers are not eligible for credit.',
            ];
        }

        $individual = CustomerCreditPolicy::query()
            ->where('business_id', $customer->business_id)
            ->where('customer_id', $customer->id)
            ->first();

        $authStatus = $individual?->authorization_status
            ?? ($customer->credit_eligibility_requested ? 'requested' : 'not_requested');

        if (in_array($authStatus, ['suspended', 'revoked', 'rejected', 'not_requested', 'requested', 'pending_approval'], true)) {
            return [
                'authorization_status' => $authStatus,
                'is_authorized' => false,
                'credit_limit' => $individual?->credit_limit,
                'credit_period_days' => $individual?->credit_period_days ?? 0,
                'warning_threshold_percent' => $individual?->warning_threshold_percent ?? 80,
                'overdue_policy' => $individual?->overdue_policy ?? 'block',
                'grace_period_days' => $individual?->grace_period_days ?? 0,
                'policy_source' => $individual ? 'individual_policy' : 'none',
                'policy_version' => $individual?->version ?? 1,
                'explanation' => "Credit is {$authStatus}.",
            ];
        }

        $groupPolicy = $customer->customer_group_id
            ? CustomerGroupCreditPolicy::query()
                ->where('business_id', $customer->business_id)
                ->where('customer_group_id', $customer->customer_group_id)
                ->where('status', 'active')
                ->first()
            : null;

        $businessSetting = BusinessCreditSetting::query()
            ->where('business_id', $customer->business_id)
            ->first();

        $creditLimit = $individual?->credit_limit
            ?? $groupPolicy?->credit_limit
            ?? $businessSetting?->default_credit_limit;

        $policySource = $individual?->credit_limit !== null
            ? 'individual_policy'
            : ($groupPolicy?->credit_limit !== null
                ? 'group_policy'
                : ($businessSetting?->default_credit_limit !== null ? 'business_default' : 'missing_limit'));

        $periodDays = $individual?->credit_period_days
            ?? $groupPolicy?->credit_period_days
            ?? $businessSetting?->default_credit_period_days
            ?? 15;

        $warningThreshold = $individual?->warning_threshold_percent
            ?? $groupPolicy?->warning_threshold_percent
            ?? $businessSetting?->default_warning_threshold_percent
            ?? 80;

        $overduePolicy = $individual?->overdue_policy
            ?? $groupPolicy?->overdue_policy
            ?? $businessSetting?->default_overdue_policy
            ?? 'block';

        $graceDays = $individual?->grace_period_days
            ?? $groupPolicy?->grace_period_days
            ?? $businessSetting?->default_grace_period_days
            ?? 0;

        $hasValidLimit = $creditLimit !== null && bccomp((string) $creditLimit, '0', 6) > 0;

        return [
            'authorization_status' => $authStatus,
            'is_authorized' => $authStatus === 'approved' && $hasValidLimit,
            'credit_limit' => $creditLimit,
            'credit_period_days' => (int) $periodDays,
            'warning_threshold_percent' => (int) $warningThreshold,
            'overdue_policy' => $overduePolicy,
            'grace_period_days' => (int) $graceDays,
            'policy_source' => $policySource,
            'policy_version' => $individual?->version ?? 1,
            'explanation' => $hasValidLimit
                ? "Approved credit limit {$creditLimit} BDT from {$policySource}."
                : 'Credit limit is zero or not configured.',
        ];
    }
}
