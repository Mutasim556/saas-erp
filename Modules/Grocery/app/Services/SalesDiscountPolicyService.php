<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Carbon\Carbon;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SalesDiscountPolicy;
use Modules\Grocery\Models\SalesDiscountReason;
use Modules\Grocery\Models\SalesDiscountRule;

class SalesDiscountPolicyService
{
    public const DEFAULT_REASONS = [
        ['code' => 'regular_customer', 'label' => 'Regular customer', 'label_bn' => 'নিয়মিত ক্রেতা', 'requires_note' => false, 'sort_order' => 1],
        ['code' => 'wholesale_negotiation', 'label' => 'Wholesale negotiation', 'label_bn' => 'পাইকারি দরদাম', 'requires_note' => false, 'sort_order' => 2],
        ['code' => 'bulk_purchase', 'label' => 'Bulk purchase', 'label_bn' => 'বাল্ক ক্রয়', 'requires_note' => false, 'sort_order' => 3],
        ['code' => 'promotional_offer', 'label' => 'Promotional offer', 'label_bn' => 'প্রোমোশনাল অফার', 'requires_note' => false, 'sort_order' => 4],
        ['code' => 'customer_satisfaction', 'label' => 'Customer satisfaction', 'label_bn' => 'ক্রেতা সন্তুষ্টি', 'requires_note' => false, 'sort_order' => 5],
        ['code' => 'clearance', 'label' => 'Clearance', 'label_bn' => 'ক্লিয়ারেন্স', 'requires_note' => false, 'sort_order' => 6],
        ['code' => 'manager_approved', 'label' => 'Manager-approved adjustment', 'label_bn' => 'ম্যানেজার অনুমোদিত', 'requires_note' => false, 'sort_order' => 7],
        ['code' => 'other', 'label' => 'Other', 'label_bn' => 'অন্যান্য', 'requires_note' => true, 'sort_order' => 8],
    ];

    public function getEffectivePolicy(int $businessId, ?int $shopId = null): SalesDiscountPolicy
    {
        if ($shopId !== null) {
            $shopPolicy = SalesDiscountPolicy::query()
                ->where('business_id', $businessId)
                ->where('shop_id', $shopId)
                ->active()
                ->latest('id')
                ->first();

            if ($shopPolicy) {
                return $shopPolicy;
            }
        }

        $businessPolicy = SalesDiscountPolicy::query()
            ->where('business_id', $businessId)
            ->whereNull('shop_id')
            ->active()
            ->latest('id')
            ->first();

        if ($businessPolicy) {
            return $businessPolicy;
        }

        return new SalesDiscountPolicy([
            'business_id' => $businessId,
            'shop_id' => $shopId,
            'name' => 'Standard POS Discount Policy',
            'enable_product_discount' => true,
            'enable_invoice_discount' => true,
            'max_cashier_product_pct' => '5.0000',
            'max_cashier_product_fixed' => null,
            'max_cashier_invoice_pct' => '5.0000',
            'max_cashier_invoice_fixed' => null,
            'max_combined_pct' => '15.0000',
            'allow_100_percent_free_item' => false,
            'min_invoice_amount_for_discount' => '0.0000',
            'require_reason' => false,
            'minimum_price_enforcement' => 'strict',
            'retail_discount_allowed' => true,
            'wholesale_discount_allowed' => true,
            'product_presets' => [5, 10, 15, 20],
            'invoice_presets' => [2, 5, 10, 15],
            'status' => 'active',
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getActiveReasons(int $businessId): array
    {
        $existing = SalesDiscountReason::query()
            ->where('business_id', $businessId)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        if ($existing->isEmpty()) {
            foreach (self::DEFAULT_REASONS as $r) {
                SalesDiscountReason::firstOrCreate(
                    ['business_id' => $businessId, 'code' => $r['code']],
                    [
                        'label' => $r['label'],
                        'label_bn' => $r['label_bn'],
                        'requires_note' => $r['requires_note'],
                        'is_active' => true,
                        'sort_order' => $r['sort_order'],
                    ],
                );
            }

            $existing = SalesDiscountReason::query()
                ->where('business_id', $businessId)
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();
        }

        return $existing->map(fn (SalesDiscountReason $r) => [
            'id' => $r->id,
            'code' => $r->code,
            'label' => $r->label,
            'label_bn' => $r->label_bn,
            'requires_note' => (bool) $r->requires_note,
        ])->all();
    }

    /**
     * Evaluate product/variant/category/customer_group discount rules.
     *
     * @return array{
     *   product_excluded: bool,
     *   invoice_excluded: bool,
     *   max_pct: string|null,
     *   max_fixed: string|null,
     *   tier_allowed: bool
     * }
     */
    public function evaluateLineRules(
        int $businessId,
        ProductVariant $variant,
        ?Customer $customer,
        string $tier,
        SalesDiscountPolicy $policy,
        ?Carbon $asOf = null,
    ): array {
        $asOf ??= now();

        $tierAllowed = $tier === 'wholesale'
            ? (bool) $policy->wholesale_discount_allowed
            : (bool) $policy->retail_discount_allowed;

        $rules = SalesDiscountRule::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $asOf))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $asOf))
            ->where(function ($q) use ($variant, $customer) {
                $q->where(fn ($sub) => $sub->where('scope_type', 'variant')->where('scope_id', $variant->id))
                    ->orWhere(fn ($sub) => $sub->where('scope_type', 'product')->where('scope_id', $variant->product_id));

                if ($variant->product?->category_id) {
                    $q->orWhere(fn ($sub) => $sub->where('scope_type', 'category')->where('scope_id', $variant->product->category_id));
                }

                if ($customer?->customer_group_id) {
                    $q->orWhere(fn ($sub) => $sub->where('scope_type', 'customer_group')->where('scope_id', $customer->customer_group_id));
                }
            })
            ->get();

        $productExcluded = ! $policy->enable_product_discount || ! $tierAllowed;
        $invoiceExcluded = ! $policy->enable_invoice_discount || ! $tierAllowed;
        $maxPct = null;
        $maxFixed = null;

        foreach ($rules as $rule) {
            if ($rule->is_excluded_from_product_discount) {
                $productExcluded = true;
            }
            if ($rule->is_excluded_from_invoice_discount) {
                $invoiceExcluded = true;
            }
            if (($tier === 'wholesale' && ! $rule->wholesale_allowed) || ($tier === 'retail' && ! $rule->retail_allowed)) {
                $tierAllowed = false;
                $productExcluded = true;
                $invoiceExcluded = true;
            }
            if ($rule->max_discount_pct !== null) {
                $maxPct = $maxPct === null || bccomp((string) $rule->max_discount_pct, $maxPct, 4) < 0
                    ? (string) $rule->max_discount_pct
                    : $maxPct;
            }
            if ($rule->max_discount_fixed !== null) {
                $maxFixed = $maxFixed === null || bccomp((string) $rule->max_discount_fixed, $maxFixed, 4) < 0
                    ? (string) $rule->max_discount_fixed
                    : $maxFixed;
            }
        }

        return [
            'product_excluded' => $productExcluded,
            'invoice_excluded' => $invoiceExcluded,
            'max_pct' => $maxPct,
            'max_fixed' => $maxFixed,
            'tier_allowed' => $tierAllowed,
        ];
    }

    public function isElevatedAuthorizer(?User $user, int $businessId): bool
    {
        if (! $user) {
            return false;
        }

        $business = Business::query()->find($businessId);
        if (! $business) {
            return false;
        }

        return $business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->where('role', BusinessRole::Owner->value)
            ->exists();
    }
}
