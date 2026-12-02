<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Models\BusinessTaxSetting;
use Modules\Grocery\Models\TaxAuditLog;
use Modules\Grocery\Models\TaxProfile;
use Modules\Grocery\Models\TaxRateVersion;

class TaxProfileService
{
    public function getSettings(int $businessId, ?int $shopId = null): BusinessTaxSetting
    {
        if ($shopId !== null) {
            $shopSetting = BusinessTaxSetting::query()
                ->where('business_id', $businessId)
                ->where('shop_id', $shopId)
                ->first();
            if ($shopSetting) {
                return $shopSetting;
            }
        }

        $businessSetting = BusinessTaxSetting::query()
            ->where('business_id', $businessId)
            ->whereNull('shop_id')
            ->first();

        return $businessSetting ?? new BusinessTaxSetting([
            'business_id' => $businessId,
            'shop_id' => $shopId,
            'is_vat_registered' => false,
            'default_inclusion_mode' => 'exclusive',
            'rounding_mode' => 'half_up_paisa',
            'display_tax_breakdown' => true,
            'require_tax_configured_for_sale' => false,
        ]);
    }

    public function updateSettings(int $businessId, ?int $shopId, int $actorId, array $data, ?string $reason = null): BusinessTaxSetting
    {
        return DB::transaction(function () use ($businessId, $shopId, $actorId, $data, $reason) {
            $existing = BusinessTaxSetting::query()
                ->where('business_id', $businessId)
                ->when($shopId !== null, fn ($q) => $q->where('shop_id', $shopId), fn ($q) => $q->whereNull('shop_id'))
                ->first();

            $prev = $existing?->toArray();

            $setting = BusinessTaxSetting::updateOrCreate(
                ['business_id' => $businessId, 'shop_id' => $shopId],
                [
                    'is_vat_registered' => (bool) ($data['is_vat_registered'] ?? false),
                    'bin_number' => $data['bin_number'] ?? null,
                    'legal_business_name' => $data['legal_business_name'] ?? null,
                    'default_inclusion_mode' => $data['default_inclusion_mode'] ?? 'exclusive',
                    'default_tax_profile_id' => ! empty($data['default_tax_profile_id']) ? (int) $data['default_tax_profile_id'] : null,
                    'rounding_mode' => $data['rounding_mode'] ?? 'half_up_paisa',
                    'display_tax_breakdown' => (bool) ($data['display_tax_breakdown'] ?? true),
                    'require_tax_configured_for_sale' => (bool) ($data['require_tax_configured_for_sale'] ?? false),
                    'effective_from' => ! empty($data['effective_from']) ? Carbon::parse($data['effective_from']) : now(),
                    'updated_by' => $actorId,
                ],
            );

            TaxAuditLog::create([
                'business_id' => $businessId,
                'shop_id' => $shopId,
                'action' => 'settings_updated',
                'previous_value' => $prev,
                'new_value' => $setting->toArray(),
                'effective_date' => $setting->effective_from ?? now(),
                'reason' => $reason ?? 'Updated business tax settings',
                'approval_status' => 'approved',
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $setting;
        });
    }

    public function createProfile(int $businessId, int $actorId, array $data): TaxProfile
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $profile = TaxProfile::create([
                'business_id' => $businessId,
                'code' => strtoupper(trim((string) $data['code'])),
                'name' => trim((string) $data['name']),
                'name_bn' => isset($data['name_bn']) ? trim((string) $data['name_bn']) : null,
                'classification' => $data['classification'],
                'component_name' => trim((string) ($data['component_name'] ?? 'VAT')),
                'calculation_method' => $data['calculation_method'] ?? 'percentage',
                'price_inclusion_mode' => $data['price_inclusion_mode'] ?? 'exclusive',
                'jurisdiction' => $data['jurisdiction'] ?? 'BD',
                'official_reference' => $data['official_reference'] ?? null,
                'requires_compliance_review' => (bool) ($data['requires_compliance_review'] ?? false),
                'description' => $data['description'] ?? null,
                'status' => $data['status'] ?? 'active',
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            $effectiveFrom = ! empty($data['effective_from']) ? Carbon::parse($data['effective_from']) : now()->startOfDay();
            $effectiveUntil = ! empty($data['effective_until']) ? Carbon::parse($data['effective_until']) : null;

            $rateValue = in_array($profile->classification, ['zero_rated', 'exempt', 'outside_scope'], true)
                ? '0.0000'
                : (string) ($data['rate'] ?? '0');

            $version = TaxRateVersion::create([
                'business_id' => $businessId,
                'tax_profile_id' => $profile->id,
                'rate' => $rateValue,
                'fixed_amount' => $data['fixed_amount'] ?? null,
                'effective_from' => $effectiveFrom,
                'effective_until' => $effectiveUntil,
                'status' => 'active',
                'reason' => $data['reason'] ?? 'Initial tax profile creation',
                'approved_by' => $actorId,
                'approved_at' => now(),
                'created_by' => $actorId,
            ]);

            TaxAuditLog::create([
                'business_id' => $businessId,
                'tax_profile_id' => $profile->id,
                'action' => 'profile_created',
                'previous_value' => null,
                'new_value' => ['profile' => $profile->toArray(), 'version' => $version->toArray()],
                'effective_date' => $effectiveFrom,
                'reason' => $version->reason,
                'approval_status' => 'approved',
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $profile->load('rateVersions');
        });
    }

    public function updateProfile(TaxProfile $profile, int $actorId, array $data): TaxProfile
    {
        return DB::transaction(function () use ($profile, $actorId, $data) {
            $prev = $profile->toArray();

            $profile->update([
                'name' => trim((string) ($data['name'] ?? $profile->name)),
                'name_bn' => array_key_exists('name_bn', $data) ? $data['name_bn'] : $profile->name_bn,
                'classification' => $data['classification'] ?? $profile->classification,
                'component_name' => $data['component_name'] ?? $profile->component_name,
                'calculation_method' => $data['calculation_method'] ?? $profile->calculation_method,
                'price_inclusion_mode' => $data['price_inclusion_mode'] ?? $profile->price_inclusion_mode,
                'official_reference' => array_key_exists('official_reference', $data) ? $data['official_reference'] : $profile->official_reference,
                'requires_compliance_review' => array_key_exists('requires_compliance_review', $data)
                    ? (bool) $data['requires_compliance_review']
                    : $profile->requires_compliance_review,
                'description' => array_key_exists('description', $data) ? $data['description'] : $profile->description,
                'status' => $data['status'] ?? $profile->status,
                'updated_by' => $actorId,
            ]);

            if (isset($data['rate'])) {
                $this->addRateVersion($profile, $actorId, [
                    'rate' => $data['rate'],
                    'fixed_amount' => $data['fixed_amount'] ?? null,
                    'effective_from' => $data['effective_from'] ?? now(),
                    'effective_until' => $data['effective_until'] ?? null,
                    'reason' => $data['reason'] ?? 'Rate updated via profile edit',
                ]);
            }

            TaxAuditLog::create([
                'business_id' => $profile->business_id,
                'tax_profile_id' => $profile->id,
                'action' => 'profile_updated',
                'previous_value' => $prev,
                'new_value' => $profile->fresh()->toArray(),
                'effective_date' => now(),
                'reason' => $data['reason'] ?? 'Profile metadata updated',
                'approval_status' => 'approved',
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $profile->fresh('rateVersions');
        });
    }

    public function addRateVersion(TaxProfile $profile, int $actorId, array $data): TaxRateVersion
    {
        return DB::transaction(function () use ($profile, $actorId, $data) {
            $from = ! empty($data['effective_from']) ? Carbon::parse($data['effective_from']) : now();
            $until = ! empty($data['effective_until']) ? Carbon::parse($data['effective_until']) : null;

            if ($until !== null && $until->lt($from)) {
                throw new InvalidArgumentException('Effective end date cannot precede effective start date.');
            }

            $activeVersions = TaxRateVersion::query()
                ->where('business_id', $profile->business_id)
                ->where('tax_profile_id', $profile->id)
                ->where('status', 'active')
                ->get();

            foreach ($activeVersions as $existing) {
                if ($existing->effective_until === null && $existing->effective_from->lt($from)) {
                    // Close prior open-ended version cleanly at $from - 1 second
                    $existing->update([
                        'effective_until' => $from->copy()->subSecond(),
                    ]);
                    continue;
                }

                $exEnd = $existing->effective_until;
                $overlaps = ($until === null || $existing->effective_from->lte($until))
                    && ($exEnd === null || $exEnd->gte($from));

                if ($overlaps) {
                    throw new InvalidArgumentException('New rate version overlaps an existing active rate effective-date window.');
                }
            }

            $rateValue = in_array($profile->classification, ['zero_rated', 'exempt', 'outside_scope'], true)
                ? '0.0000'
                : (string) ($data['rate'] ?? '0');

            $version = TaxRateVersion::create([
                'business_id' => $profile->business_id,
                'tax_profile_id' => $profile->id,
                'rate' => $rateValue,
                'fixed_amount' => $data['fixed_amount'] ?? null,
                'effective_from' => $from,
                'effective_until' => $until,
                'status' => 'active',
                'reason' => $data['reason'] ?? 'New tax rate version',
                'approved_by' => $actorId,
                'approved_at' => now(),
                'created_by' => $actorId,
            ]);

            TaxAuditLog::create([
                'business_id' => $profile->business_id,
                'tax_profile_id' => $profile->id,
                'action' => 'rate_version_added',
                'previous_value' => null,
                'new_value' => $version->toArray(),
                'effective_date' => $from,
                'reason' => $version->reason,
                'approval_status' => 'approved',
                'actor_id' => $actorId,
                'created_at' => now(),
            ]);

            return $version;
        });
    }
}
