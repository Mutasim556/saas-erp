<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SkuHistory;
use Modules\Grocery\Models\SkuSetting;

class SkuGenerationService
{
    public const SUPPORTED_TOKENS = [
        'PREFIX',
        'CATEGORY',
        'BRAND',
        'VARIANT',
        'PRODUCT_CODE',
        'VARIANT_CODE',
        'SEQ',
    ];

    public const MAX_LENGTH = 100;

    public function getOrCreateSettings(int $businessId): SkuSetting
    {
        return SkuSetting::firstOrCreate(
            ['business_id' => $businessId],
            [
                'auto_generate' => true,
                'allow_manual_override' => true,
                'template' => 'SKU-{SEQ}',
                'prefix' => null,
                'separator' => '-',
                'sequence_padding' => 6,
                'next_sequence' => 1,
            ]
        );
    }

    public function validateTemplate(string $template): void
    {
        $trimmed = trim($template);
        if ($trimmed === '') {
            throw new InvalidArgumentException('SKU template cannot be empty.');
        }

        preg_match_all('/\{([A-Z0-9_]+)\}/', $trimmed, $matches);
        foreach ($matches[1] ?? [] as $token) {
            if (! in_array($token, self::SUPPORTED_TOKENS, true)) {
                throw new InvalidArgumentException("Unsupported SKU template token: {{$token}}.");
            }
        }
    }

    public function normalizeSku(string $sku): string
    {
        $normalized = strtoupper(trim($sku));
        $normalized = preg_replace('/[^A-Z0-9\-_]/', '', $normalized) ?? '';

        if ($normalized === '') {
            throw new InvalidArgumentException('SKU must contain valid alphanumeric characters (A-Z, 0-9, -, _).');
        }

        if (strlen($normalized) > self::MAX_LENGTH) {
            throw new InvalidArgumentException('SKU cannot exceed '.self::MAX_LENGTH.' characters.');
        }

        return $normalized;
    }

    public function isSkuAvailable(int $businessId, string $sku, ?int $ignoreVariantId = null): bool
    {
        $normalized = $this->normalizeSku($sku);

        $inVariants = ProductVariant::withTrashed()
            ->where('business_id', $businessId)
            ->where('sku', $normalized)
            ->when($ignoreVariantId, fn ($q) => $q->where('id', '!=', $ignoreVariantId))
            ->exists();

        if ($inVariants) {
            return false;
        }

        return ! SkuHistory::query()
            ->where('business_id', $businessId)
            ->where('previous_sku', $normalized)
            ->exists();
    }

    public function preview(int $businessId, ?ProductVariant $variant = null, ?array $overrideSettings = null): string
    {
        $settings = $this->getOrCreateSettings($businessId);
        $template = $overrideSettings['template'] ?? $settings->template;
        $this->validateTemplate($template);

        $prefix = $overrideSettings['prefix'] ?? $settings->prefix ?? '';
        $separator = $overrideSettings['separator'] ?? $settings->separator ?? '-';
        $padding = (int) ($overrideSettings['sequence_padding'] ?? $settings->sequence_padding);
        $seq = (int) $settings->next_sequence;

        return $this->resolveTemplate($template, $prefix, $separator, $padding, $seq, $variant);
    }

    public function assignAutomaticSku(ProductVariant $variant, ?int $userId = null): ProductVariant
    {
        if (! empty($variant->sku)) {
            return $variant;
        }

        return DB::transaction(function () use ($variant, $userId): ProductVariant {
            $settings = SkuSetting::query()
                ->where('business_id', $variant->business_id)
                ->lockForUpdate()
                ->first();

            if (! $settings) {
                $settings = $this->getOrCreateSettings($variant->business_id);
                $settings = SkuSetting::query()->where('id', $settings->id)->lockForUpdate()->firstOrFail();
            }

            $variant->loadMissing(['product.category', 'product.brand', 'attributeValues']);

            $seq = $settings->next_sequence;
            do {
                $candidate = $this->resolveTemplate(
                    $settings->template,
                    $settings->prefix ?? '',
                    $settings->separator ?? '-',
                    $settings->sequence_padding,
                    $seq,
                    $variant
                );
                $seq++;
            } while (! $this->isSkuAvailable($variant->business_id, $candidate, $variant->id));

            $settings->update(['next_sequence' => $seq]);

            $variant->update([
                'sku' => $candidate,
                'sku_assigned_at' => now(),
                'sku_assigned_by' => $userId,
            ]);

            return $variant->fresh();
        });
    }

    public function assignManualSku(ProductVariant $variant, string $rawSku, ?int $userId = null, ?string $reason = null): ProductVariant
    {
        $settings = $this->getOrCreateSettings($variant->business_id);
        if (! $settings->allow_manual_override && empty($reason)) {
            throw new InvalidArgumentException('Manual SKU override is disabled for this business.');
        }

        $normalized = $this->normalizeSku($rawSku);

        if ($variant->sku === $normalized) {
            return $variant;
        }

        if (! $this->isSkuAvailable($variant->business_id, $normalized, $variant->id)) {
            throw new InvalidArgumentException("SKU \"{$normalized}\" is already in use or reserved in history.");
        }

        return DB::transaction(function () use ($variant, $normalized, $userId, $reason): ProductVariant {
            if (! empty($variant->sku)) {
                SkuHistory::create([
                    'business_id' => $variant->business_id,
                    'variant_id' => $variant->id,
                    'previous_sku' => $variant->sku,
                    'new_sku' => $normalized,
                    'reason' => $reason ?? 'Manual SKU update',
                    'changed_by' => $userId,
                    'created_at' => now(),
                ]);
            }

            $variant->update([
                'sku' => $normalized,
                'sku_assigned_at' => now(),
                'sku_assigned_by' => $userId,
            ]);

            return $variant->fresh();
        });
    }

    protected function resolveTemplate(
        string $template,
        string $prefix,
        string $separator,
        int $padding,
        int $sequence,
        ?ProductVariant $variant = null
    ): string {
        $seqStr = str_pad((string) $sequence, max(1, $padding), '0', STR_PAD_LEFT);

        $catToken = $variant?->product?->category?->code
            ? $this->cleanToken($variant->product->category->code)
            : 'GEN';

        $brandToken = $variant?->product?->brand?->name
            ? $this->cleanToken(substr($variant->product->brand->name, 0, 4))
            : '';

        $varToken = '';
        if ($variant && $variant->attributeValues->isNotEmpty()) {
            $varToken = $this->cleanToken($variant->attributeValues->pluck('value')->implode(''));
        }

        $replacements = [
            '{PREFIX}' => $this->cleanToken($prefix),
            '{CATEGORY}' => $catToken,
            '{BRAND}' => $brandToken,
            '{VARIANT}' => $varToken,
            '{PRODUCT_CODE}' => $this->cleanToken($variant?->product?->code ?? 'PRD0001'),
            '{VARIANT_CODE}' => $this->cleanToken($variant?->code ?? 'VAR0001'),
            '{SEQ}' => $seqStr,
        ];

        $raw = strtr($template, $replacements);
        $sep = preg_quote($separator ?: '-', '/');
        $collapsed = preg_replace("/{$sep}{2,}/", $separator ?: '-', $raw) ?? $raw;
        $trimmed = trim($collapsed, $separator ?: '-');

        return $this->normalizeSku($trimmed);
    }

    protected function cleanToken(string $value): string
    {
        return preg_replace('/[^A-Z0-9]/', '', strtoupper($value)) ?? '';
    }
}
