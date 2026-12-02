<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Modules\Grocery\Models\BusinessTaxSetting;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\TaxProfile;
use Modules\Grocery\Models\TaxRateVersion;

class TaxResolutionService
{
    public function __construct(
        protected TaxProfileService $profileService,
    ) {}

    /**
     * Resolve applicable tax profile, rate version, and inclusion mode using deterministic precedence:
     * Variant -> Product -> Category -> Business/Shop Default -> Unresolved.
     *
     * @return array<string, mixed>
     */
    public function resolveForVariant(
        int $businessId,
        ProductVariant $variant,
        ?int $shopId = null,
        ?Carbon $asOf = null,
        ?BusinessTaxSetting $setting = null,
    ): array {
        $asOf ??= now();
        $setting ??= $this->profileService->getSettings($businessId, $shopId);
        $variant->loadMissing(['product.category']);

        $profileId = null;
        $source = 'unresolved';

        if (! empty($variant->tax_profile_id)) {
            $profileId = (int) $variant->tax_profile_id;
            $source = 'variant';
        } elseif (! empty($variant->product?->tax_profile_id)) {
            $profileId = (int) $variant->product->tax_profile_id;
            $source = 'product';
        } elseif (! empty($variant->product?->category?->tax_profile_id)) {
            $profileId = (int) $variant->product->category->tax_profile_id;
            $source = 'category';
        } elseif (! empty($setting->default_tax_profile_id)) {
            $profileId = (int) $setting->default_tax_profile_id;
            $source = 'business_default';
        }

        if ($profileId === null) {
            return [
                'status' => 'unresolved',
                'source' => 'unresolved',
                'tax_profile_id' => null,
                'tax_rate_version_id' => null,
                'profile_code' => null,
                'profile_name' => 'Unconfigured',
                'classification' => 'unresolved',
                'component_name' => 'VAT',
                'calculation_method' => 'percentage',
                'inclusion_mode' => $setting->default_inclusion_mode ?? 'exclusive',
                'rate' => '0.0000',
                'fixed_amount' => null,
                'official_reference' => null,
                'requires_compliance_review' => true,
            ];
        }

        $profile = TaxProfile::query()
            ->where('business_id', $businessId)
            ->where('id', $profileId)
            ->where('status', 'active')
            ->first();

        if (! $profile) {
            return [
                'status' => 'unresolved',
                'source' => $source,
                'tax_profile_id' => $profileId,
                'tax_rate_version_id' => null,
                'profile_code' => null,
                'profile_name' => 'Inactive / Missing Profile',
                'classification' => 'unresolved',
                'component_name' => 'VAT',
                'calculation_method' => 'percentage',
                'inclusion_mode' => $setting->default_inclusion_mode ?? 'exclusive',
                'rate' => '0.0000',
                'fixed_amount' => null,
                'official_reference' => null,
                'requires_compliance_review' => true,
            ];
        }

        $version = TaxRateVersion::query()
            ->where('business_id', $businessId)
            ->where('tax_profile_id', $profile->id)
            ->where('status', 'active')
            ->where('effective_from', '<=', $asOf)
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $asOf))
            ->orderByDesc('effective_from')
            ->orderByDesc('id')
            ->first();

        if (! $version) {
            return [
                'status' => 'unresolved',
                'source' => $source,
                'tax_profile_id' => $profile->id,
                'tax_rate_version_id' => null,
                'profile_code' => $profile->code,
                'profile_name' => $profile->name,
                'classification' => $profile->classification,
                'component_name' => $profile->component_name,
                'calculation_method' => $profile->calculation_method,
                'inclusion_mode' => $profile->price_inclusion_mode,
                'rate' => '0.0000',
                'fixed_amount' => null,
                'official_reference' => $profile->official_reference,
                'requires_compliance_review' => true,
            ];
        }

        $inclusionMode = $this->resolveInclusionMode($variant, $profile, $setting);

        return [
            'status' => 'resolved',
            'source' => $source,
            'tax_profile_id' => $profile->id,
            'tax_rate_version_id' => $version->id,
            'profile_code' => $profile->code,
            'profile_name' => $profile->name,
            'profile_name_bn' => $profile->name_bn,
            'classification' => $profile->classification,
            'component_name' => $profile->component_name,
            'calculation_method' => $profile->calculation_method,
            'inclusion_mode' => $inclusionMode,
            'rate' => (string) $version->rate,
            'fixed_amount' => $version->fixed_amount !== null ? (string) $version->fixed_amount : null,
            'official_reference' => $profile->official_reference,
            'requires_compliance_review' => (bool) $profile->requires_compliance_review,
        ];
    }

    private function resolveInclusionMode(ProductVariant $variant, TaxProfile $profile, BusinessTaxSetting $setting): string
    {
        foreach ([
            $variant->tax_inclusion_override,
            $variant->product?->tax_inclusion_override,
            $variant->product?->category?->tax_inclusion_override,
        ] as $override) {
            if (in_array($override, ['inclusive', 'exclusive'], true)) {
                return $override;
            }
        }

        return in_array($profile->price_inclusion_mode, ['inclusive', 'exclusive'], true)
            ? $profile->price_inclusion_mode
            : ($setting->default_inclusion_mode ?? 'exclusive');
    }
}
