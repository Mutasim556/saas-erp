<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\PrintAuditLog;
use Modules\Grocery\Models\PrintProfile;
use Modules\Grocery\Models\PrintSetting;

class PrintSettingsService
{
    /**
     * Resolve effective print settings using deterministic precedence:
     * Document overrides -> User/Terminal Profile -> Shop Default -> Business Default -> System Defaults.
     *
     * @param  array<string, mixed>  $documentOverrides
     * @return array<string, mixed>
     */
    public function resolveEffectiveSettings(
        Business $business,
        ?Shop $shop = null,
        ?User $user = null,
        array $documentOverrides = [],
    ): array {
        $bizSetting = PrintSetting::query()
            ->where('business_id', $business->id)
            ->whereNull('shop_id')
            ->first();

        $shopSetting = $shop
            ? PrintSetting::query()
                ->where('business_id', $business->id)
                ->where('shop_id', $shop->id)
                ->first()
            : null;

        $profile = null;
        if ($user) {
            $profile = PrintProfile::query()
                ->where('business_id', $business->id)
                ->where('user_id', $user->id)
                ->when($shop, fn ($q) => $q->where(fn ($sq) => $sq->where('shop_id', $shop->id)->orWhereNull('shop_id')))
                ->orderByDesc('is_default')
                ->orderByDesc('id')
                ->first();
        }

        $pick = static function (string $key, mixed $fallback = null) use ($documentOverrides, $profile, $shopSetting, $bizSetting): mixed {
            if (array_key_exists($key, $documentOverrides) && $documentOverrides[$key] !== null && $documentOverrides[$key] !== '') {
                return $documentOverrides[$key];
            }
            if ($profile && isset($profile->{$key}) && $profile->{$key} !== null && $profile->{$key} !== '') {
                return $profile->{$key};
            }
            if ($shopSetting && isset($shopSetting->{$key}) && $shopSetting->{$key} !== null && $shopSetting->{$key} !== '') {
                return $shopSetting->{$key};
            }
            if ($bizSetting && isset($bizSetting->{$key}) && $bizSetting->{$key} !== null && $bizSetting->{$key} !== '') {
                return $bizSetting->{$key};
            }

            return $fallback;
        };

        $paperSize = (string) ($documentOverrides['paper_size']
            ?? $profile?->paper_size
            ?? $shopSetting?->default_paper_size
            ?? $bizSetting?->default_paper_size
            ?? '80mm');

        $language = (string) ($documentOverrides['language']
            ?? $profile?->default_language
            ?? $shopSetting?->default_language
            ?? $bizSetting?->default_language
            ?? 'bilingual');

        $copyType = (string) ($documentOverrides['copy_type']
            ?? $shopSetting?->default_copy_mode
            ?? $bizSetting?->default_copy_mode
            ?? 'customer');

        $copyCount = (int) ($documentOverrides['copy_count']
            ?? $profile?->copy_count
            ?? $shopSetting?->default_copy_count
            ?? $bizSetting?->default_copy_count
            ?? 1);

        return [
            'business_name_en' => $pick('business_name_en', $business->name ?? 'Grocery ERP'),
            'business_name_bn' => $pick('business_name_bn', null),
            'shop_name' => $shop?->name ?? 'Main Shop',
            'logo_path' => $pick('logo_path', $business->logo_path ?? null),
            'show_logo' => (bool) $pick('show_logo', true),
            'address_en' => $pick('address_en', $shop?->address ?? $business->address ?? null),
            'address_bn' => $pick('address_bn', null),
            'phone' => $pick('phone', $shop?->phone ?? $business->phone ?? null),
            'email' => $pick('email', $business->email ?? null),
            'website' => $pick('website', null),
            'tax_registration_no' => $pick('tax_registration_no', null),
            'accent_color' => (string) $pick('accent_color', '#4f46e5'),
            'paper_size' => in_array($paperSize, ['a4', '80mm', '58mm'], true) ? $paperSize : '80mm',
            'language' => in_array($language, ['en', 'bn', 'bilingual'], true) ? $language : 'bilingual',
            'numeral_style' => (string) $pick('numeral_style', 'en'),
            'copy_type' => in_array($copyType, ['customer', 'office', 'both'], true) ? $copyType : 'customer',
            'copy_count' => max(1, min(5, $copyCount)),
            'auto_open_print_dialog' => (bool) $pick('auto_open_print_dialog', false),
            'a4_margin_top_mm' => (float) $pick('a4_margin_top_mm', 10.0),
            'a4_margin_right_mm' => (float) $pick('a4_margin_right_mm', 10.0),
            'a4_margin_bottom_mm' => (float) $pick('a4_margin_bottom_mm', 10.0),
            'a4_margin_left_mm' => (float) $pick('a4_margin_left_mm', 10.0),
            'thermal_80_width_mm' => (float) ($profile?->paper_size === '80mm' && $profile->printable_width_mm ? $profile->printable_width_mm : $pick('thermal_80_width_mm', 72.0)),
            'thermal_80_margin_mm' => (float) ($profile?->paper_size === '80mm' && $profile->margin_mm !== null ? $profile->margin_mm : $pick('thermal_80_margin_mm', 3.0)),
            'thermal_58_width_mm' => (float) ($profile?->paper_size === '58mm' && $profile->printable_width_mm ? $profile->printable_width_mm : $pick('thermal_58_width_mm', 48.0)),
            'thermal_58_margin_mm' => (float) ($profile?->paper_size === '58mm' && $profile->margin_mm !== null ? $profile->margin_mm : $pick('thermal_58_margin_mm', 2.0)),
            'show_product_bangla_name' => (bool) $pick('show_product_bangla_name', true),
            'show_sku' => (bool) $pick('show_sku', true),
            'show_product_barcode' => (bool) $pick('show_product_barcode', false),
            'show_discount_detail' => (bool) $pick('show_discount_detail', true),
            'show_customer_account_summary' => (bool) $pick('show_customer_account_summary', true),
            'show_signatures' => (bool) $pick('show_signatures', true),
            'show_invoice_barcode' => (bool) $pick('show_invoice_barcode', true),
            'show_qr_code' => (bool) $pick('show_qr_code', false),
            'header_message' => $pick('header_message', null),
            'footer_message' => $pick('footer_message', null),
            'thank_you_message' => (string) $pick('thank_you_message', 'Thank you for shopping with us!'),
            'thank_you_message_bn' => (string) $pick('thank_you_message_bn', 'আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!'),
            'return_policy_text' => $pick('return_policy_text', null),
            'customer_signature_label' => (string) $pick('customer_signature_label', 'Customer Signature'),
            'authorized_signature_label' => (string) $pick('authorized_signature_label', 'Authorized Signature'),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function saveSetting(Business $business, ?int $shopId, array $data, ?User $actor = null): PrintSetting
    {
        return PrintSetting::query()->updateOrCreate(
            [
                'business_id' => $business->id,
                'shop_id' => $shopId,
            ],
            array_merge($data, [
                'business_id' => $business->id,
                'shop_id' => $shopId,
                'updated_by' => $actor?->id,
            ])
        );
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    public function recordAudit(
        int $businessId,
        ?int $shopId,
        ?int $userId,
        string $documentType,
        ?int $documentId,
        string $documentReference,
        string $eventType,
        string $paperSize,
        string $language,
        string $copyType = 'customer',
        int $copyCount = 1,
        array $metadata = [],
    ): PrintAuditLog {
        return PrintAuditLog::query()->create([
            'business_id' => $businessId,
            'shop_id' => $shopId,
            'user_id' => $userId,
            'document_type' => $documentType,
            'document_id' => $documentId,
            'document_reference' => $documentReference,
            'event_type' => $eventType,
            'paper_size' => in_array($paperSize, ['a4', '80mm', '58mm'], true) ? $paperSize : 'a4',
            'language' => in_array($language, ['en', 'bn', 'bilingual'], true) ? $language : 'en',
            'copy_type' => in_array($copyType, ['customer', 'office', 'both'], true) ? $copyType : 'customer',
            'copy_count' => max(1, min(5, $copyCount)),
            'metadata_json' => $metadata ?: null,
        ]);
    }
}
