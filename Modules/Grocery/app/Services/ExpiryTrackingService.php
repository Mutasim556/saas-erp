<?php

namespace Modules\Grocery\Services;

use Carbon\CarbonImmutable;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Enums\ExpiryStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\ExpiryNotification;
use Modules\Grocery\Models\ExpirySetting;
use Modules\Grocery\Models\ProductVariant;

class ExpiryTrackingService
{
    public const DEFAULT_TIMEZONE = 'Asia/Dhaka';

    /**
     * Resolve effective expiry settings: Variant -> Category -> Business Default -> System Default.
     *
     * @return array<string, mixed>
     */
    public function resolveSettings(int $businessId, ?ProductVariant $variant = null): array
    {
        $defaults = [
            'early_warning_days' => 90,
            'near_expiry_days' => 30,
            'critical_days' => 7,
            'block_expiry_day_sales' => true,
            'min_remaining_shelf_life_days' => 0,
            'default_allocation_strategy' => 'fefo',
            'notifications_enabled' => true,
            'daily_check_time' => '08:00',
        ];

        $businessSetting = ExpirySetting::query()
            ->where('business_id', $businessId)
            ->whereNull('category_id')
            ->whereNull('variant_id')
            ->first();

        $categorySetting = null;
        $variantSetting = null;

        if ($variant) {
            $variant->loadMissing('product:id,category_id');
            if ($variant->product?->category_id) {
                $categorySetting = ExpirySetting::query()
                    ->where('business_id', $businessId)
                    ->where('category_id', $variant->product->category_id)
                    ->whereNull('variant_id')
                    ->first();
            }

            $variantSetting = ExpirySetting::query()
                ->where('business_id', $businessId)
                ->where('variant_id', $variant->id)
                ->first();
        }

        $effective = $variantSetting ?? $categorySetting ?? $businessSetting;

        if (! $effective) {
            return $defaults;
        }

        return [
            'early_warning_days' => $effective->early_warning_days,
            'near_expiry_days' => $effective->near_expiry_days,
            'critical_days' => $effective->critical_days,
            'block_expiry_day_sales' => (bool) $effective->block_expiry_day_sales,
            'min_remaining_shelf_life_days' => $effective->min_remaining_shelf_life_days,
            'default_allocation_strategy' => $effective->default_allocation_strategy,
            'notifications_enabled' => (bool) $effective->notifications_enabled,
            'daily_check_time' => $effective->daily_check_time,
        ];
    }

    public function getBusinessToday(int $businessId, ?CarbonImmutable $now = null): CarbonImmutable
    {
        $timezone = Business::query()->where('id', $businessId)->value('timezone') ?: self::DEFAULT_TIMEZONE;

        return ($now ?? CarbonImmutable::now($timezone))->setTimezone($timezone)->startOfDay();
    }

    /**
     * Evaluate a batch's expiry status and remaining calendar days.
     *
     * @return array{status: ExpiryStatus, remaining_days: int|null, is_eligible_for_sale: bool}
     */
    public function evaluateBatch(Batch $batch, ?CarbonImmutable $today = null): array
    {
        $batch->loadMissing('variant.product');
        $settings = $this->resolveSettings($batch->business_id, $batch->variant);
        $today = $today ?? $this->getBusinessToday($batch->business_id);

        if (! $batch->expiry_date) {
            $requiresExpiry = (bool) ($batch->variant?->track_expiry ?? false);

            return [
                'status' => $requiresExpiry ? ExpiryStatus::Unknown : ExpiryStatus::NotApplicable,
                'remaining_days' => null,
                'is_eligible_for_sale' => ! $requiresExpiry && $batch->status === BatchStatus::Active,
            ];
        }

        $expiryDay = CarbonImmutable::parse($batch->expiry_date->toDateString(), $today->getTimezone())->startOfDay();
        $remainingDays = (int) $today->diffInDays($expiryDay, false);

        if ($remainingDays < 0) {
            $status = ExpiryStatus::Expired;
        } elseif ($remainingDays === 0) {
            $status = ExpiryStatus::ExpiresToday;
        } elseif ($remainingDays <= $settings['critical_days']) {
            $status = ExpiryStatus::Critical;
        } elseif ($remainingDays <= $settings['near_expiry_days']) {
            $status = ExpiryStatus::NearExpiry;
        } elseif ($remainingDays <= $settings['early_warning_days']) {
            $status = ExpiryStatus::ExpiringSoon;
        } else {
            $status = ExpiryStatus::Safe;
        }

        $isEligible = $batch->status === BatchStatus::Active
            && $remainingDays >= 0
            && ! ($remainingDays === 0 && $settings['block_expiry_day_sales'])
            && $remainingDays >= $settings['min_remaining_shelf_life_days'];

        return [
            'status' => $status,
            'remaining_days' => $remainingDays,
            'is_eligible_for_sale' => $isEligible,
        ];
    }

    /**
     * Generate deduplicated expiry notifications for a business.
     *
     * @return array{created: int, skipped: int}
     */
    public function generateNotificationsForBusiness(Business $business, bool $dryRun = false, ?CarbonImmutable $today = null): array
    {
        $settings = $this->resolveSettings($business->id);
        if (! $settings['notifications_enabled']) {
            return ['created' => 0, 'skipped' => 0];
        }

        $today = $today ?? $this->getBusinessToday($business->id);
        $recipientId = $business->owner_id ?? $business->created_by;
        $created = 0;
        $skipped = 0;

        $balances = BatchStockBalance::query()
            ->where('business_id', $business->id)
            ->where('quantity_on_hand', '>', 0)
            ->with(['batch.variant.product'])
            ->get();

        foreach ($balances as $balance) {
            $batch = $balance->batch;
            if (! $batch) {
                continue;
            }

            $eval = $this->evaluateBatch($batch, $today);
            $alertStatuses = [
                ExpiryStatus::ExpiringSoon,
                ExpiryStatus::NearExpiry,
                ExpiryStatus::Critical,
                ExpiryStatus::ExpiresToday,
                ExpiryStatus::Expired,
                ExpiryStatus::Unknown,
            ];

            if (! in_array($eval['status'], $alertStatuses, true)) {
                continue;
            }

            $expiryKey = $batch->expiry_date ? $batch->expiry_date->toDateString() : 'none';
            $dedupKey = "{$business->id}:{$recipientId}:{$batch->id}:{$balance->warehouse_id}:{$eval['status']->value}:{$expiryKey}";

            $exists = ExpiryNotification::query()
                ->where('business_id', $business->id)
                ->where('dedup_key', $dedupKey)
                ->exists();

            if ($exists) {
                $skipped++;
                continue;
            }

            if (! $dryRun) {
                ExpiryNotification::create([
                    'business_id' => $business->id,
                    'recipient_id' => $recipientId,
                    'batch_id' => $batch->id,
                    'variant_id' => $batch->variant_id,
                    'warehouse_id' => $balance->warehouse_id,
                    'expiry_date' => $batch->expiry_date,
                    'warning_stage' => $eval['status']->value,
                    'dedup_key' => $dedupKey,
                    'affected_quantity' => (string) $balance->quantity_on_hand,
                    'evaluated_at' => now(),
                ]);
            }

            $created++;
        }

        return ['created' => $created, 'skipped' => $skipped];
    }
}
