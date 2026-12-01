<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\BusinessCreditSetting;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerCreditPolicyHistory;

class CustomerCreditControlService
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function saveCustomerPolicy(Customer $customer, int $actorId, array $data): CustomerCreditPolicy
    {
        if ($customer->is_walk_in) {
            throw ValidationException::withMessages([
                'customer_id' => 'Walk-in customers cannot be assigned a credit policy.',
            ]);
        }

        return DB::transaction(function () use ($customer, $actorId, $data) {
            $existing = CustomerCreditPolicy::query()
                ->where('business_id', $customer->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->first();

            $prev = $existing ? $existing->only(['authorization_status', 'credit_limit', 'credit_period_days', 'overdue_policy']) : null;
            $authStatus = $data['authorization_status'] ?? ($existing?->authorization_status ?? 'approved');

            $policy = CustomerCreditPolicy::updateOrCreate(
                ['business_id' => $customer->business_id, 'customer_id' => $customer->id],
                [
                    'authorization_status' => $authStatus,
                    'credit_limit' => $data['credit_limit'] ?? $existing?->credit_limit,
                    'credit_period_days' => $data['credit_period_days'] ?? $existing?->credit_period_days,
                    'warning_threshold_percent' => $data['warning_threshold_percent'] ?? $existing?->warning_threshold_percent,
                    'overdue_policy' => $data['overdue_policy'] ?? $existing?->overdue_policy,
                    'grace_period_days' => $data['grace_period_days'] ?? $existing?->grace_period_days,
                    'effective_date' => $data['effective_date'] ?? $existing?->effective_date,
                    'expiry_date' => $data['expiry_date'] ?? $existing?->expiry_date,
                    'approved_by' => $authStatus === 'approved' ? $actorId : $existing?->approved_by,
                    'approved_at' => $authStatus === 'approved' ? now() : $existing?->approved_at,
                    'version' => ($existing?->version ?? 0) + 1,
                    'reason' => $data['reason'] ?? null,
                    'notes' => $data['notes'] ?? null,
                ],
            );

            CustomerCreditPolicyHistory::create([
                'business_id' => $customer->business_id,
                'customer_id' => $customer->id,
                'action' => $existing ? 'policy_updated' : 'policy_created',
                'previous_values' => $prev,
                'new_values' => $policy->only(['authorization_status', 'credit_limit', 'credit_period_days', 'overdue_policy']),
                'reason' => $data['reason'] ?? null,
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $policy;
        });
    }

    public function suspend(Customer $customer, int $actorId, string $reason, ?string $reviewDate = null): CustomerCreditPolicy
    {
        return DB::transaction(function () use ($customer, $actorId, $reason, $reviewDate) {
            $policy = CustomerCreditPolicy::query()
                ->where('business_id', $customer->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->firstOrCreate(
                    ['business_id' => $customer->business_id, 'customer_id' => $customer->id],
                    ['authorization_status' => 'suspended', 'version' => 1],
                );

            $prevStatus = $policy->authorization_status;
            $policy->update([
                'authorization_status' => 'suspended',
                'suspension_reason' => $reason,
                'suspended_at' => now(),
                'suspended_by' => $actorId,
                'review_date' => $reviewDate,
                'version' => $policy->version + 1,
            ]);

            CustomerCreditPolicyHistory::create([
                'business_id' => $customer->business_id,
                'customer_id' => $customer->id,
                'action' => 'suspended',
                'previous_values' => ['authorization_status' => $prevStatus],
                'new_values' => ['authorization_status' => 'suspended'],
                'reason' => $reason,
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $policy->fresh();
        });
    }

    public function reinstate(Customer $customer, int $actorId, string $reason): CustomerCreditPolicy
    {
        return DB::transaction(function () use ($customer, $actorId, $reason) {
            $policy = CustomerCreditPolicy::query()
                ->where('business_id', $customer->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->firstOrFail();

            $policy->update([
                'authorization_status' => 'approved',
                'suspension_reason' => null,
                'approved_by' => $actorId,
                'approved_at' => now(),
                'version' => $policy->version + 1,
            ]);

            CustomerCreditPolicyHistory::create([
                'business_id' => $customer->business_id,
                'customer_id' => $customer->id,
                'action' => 'reinstated',
                'previous_values' => ['authorization_status' => 'suspended'],
                'new_values' => ['authorization_status' => 'approved'],
                'reason' => $reason,
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $policy->fresh();
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateBusinessSettings(int $businessId, int $actorId, array $data): BusinessCreditSetting
    {
        return BusinessCreditSetting::updateOrCreate(
            ['business_id' => $businessId],
            [
                'default_credit_limit' => $data['default_credit_limit'] ?? null,
                'default_credit_period_days' => (int) ($data['default_credit_period_days'] ?? 15),
                'default_warning_threshold_percent' => (int) ($data['default_warning_threshold_percent'] ?? 80),
                'default_overdue_policy' => $data['default_overdue_policy'] ?? 'block',
                'default_grace_period_days' => (int) ($data['default_grace_period_days'] ?? 0),
                'updated_by' => $actorId,
            ],
        );
    }
}
