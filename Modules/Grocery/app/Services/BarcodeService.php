<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Enums\BarcodeSymbology;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\BarcodeHistory;
use Modules\Grocery\Models\BarcodeSetting;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\VariantUnit;

class BarcodeService
{
    public function getOrCreateSettings(int $businessId): BarcodeSetting
    {
        return BarcodeSetting::firstOrCreate(
            ['business_id' => $businessId],
            [
                'prefix' => 'INT',
                'sequence_padding' => 8,
                'default_symbology' => BarcodeSymbology::Code128->value,
                'auto_generate' => true,
                'next_sequence' => 1,
            ]
        );
    }

    public function validateFormat(string $barcode, BarcodeSymbology|string $symbology): string
    {
        $trimmed = trim($barcode);
        $sym = $symbology instanceof BarcodeSymbology ? $symbology : BarcodeSymbology::from($symbology);

        if ($trimmed === '' || strlen($trimmed) > 100) {
            throw new InvalidArgumentException('Barcode must be between 1 and 100 characters.');
        }

        match ($sym) {
            BarcodeSymbology::Ean13 => $this->validateGtin($trimmed, 13, 'EAN-13'),
            BarcodeSymbology::Ean8 => $this->validateGtin($trimmed, 8, 'EAN-8'),
            BarcodeSymbology::Upca => $this->validateGtin($trimmed, 12, 'UPC-A'),
            BarcodeSymbology::Code128 => $this->validateCode128($trimmed),
        };

        return $trimmed;
    }

    public function isBarcodeAvailable(int $businessId, string $barcode, ?int $ignoreBarcodeId = null): bool
    {
        $candidates = [$barcode];
        if (preg_match('/^\d{12}$/', $barcode)) {
            $candidates[] = '0'.$barcode;
        } elseif (preg_match('/^0(\d{12})$/', $barcode, $m)) {
            $candidates[] = $m[1];
        }

        $exists = Barcode::query()
            ->where('business_id', $businessId)
            ->whereIn('barcode', $candidates)
            ->when($ignoreBarcodeId, fn ($q) => $q->where('id', '!=', $ignoreBarcodeId))
            ->exists();

        if ($exists) {
            return false;
        }

        return ! BarcodeHistory::query()
            ->where('business_id', $businessId)
            ->whereIn('previous_barcode', $candidates)
            ->exists();
    }

    public function generateInternalBarcode(ProductVariant $variant, VariantUnit $variantUnit, bool $isPrimary = false, ?int $userId = null): Barcode
    {
        if ((int) $variantUnit->variant_id !== (int) $variant->id || (int) $variantUnit->business_id !== (int) $variant->business_id) {
            throw new InvalidArgumentException('Variant unit does not belong to the specified variant.');
        }

        return DB::transaction(function () use ($variant, $variantUnit, $isPrimary, $userId): Barcode {
            $settings = BarcodeSetting::query()
                ->where('business_id', $variant->business_id)
                ->lockForUpdate()
                ->first();

            if (! $settings) {
                $settings = $this->getOrCreateSettings($variant->business_id);
                $settings = BarcodeSetting::query()->where('id', $settings->id)->lockForUpdate()->firstOrFail();
            }

            $seq = $settings->next_sequence;
            $prefix = strtoupper(trim($settings->prefix ?: 'INT'));
            do {
                $candidate = $prefix.'-'.str_pad((string) $seq, max(1, $settings->sequence_padding), '0', STR_PAD_LEFT);
                $seq++;
            } while (! $this->isBarcodeAvailable($variant->business_id, $candidate));

            $settings->update(['next_sequence' => $seq]);

            if ($isPrimary) {
                Barcode::query()
                    ->where('business_id', $variant->business_id)
                    ->where('variant_id', $variant->id)
                    ->update(['is_primary' => false]);
            }

            return Barcode::create([
                'business_id' => $variant->business_id,
                'variant_id' => $variant->id,
                'variant_unit_id' => $variantUnit->id,
                'barcode' => $candidate,
                'symbology' => $settings->default_symbology,
                'source' => 'internal',
                'is_primary' => $isPrimary,
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);
        });
    }

    public function assignManufacturerBarcode(
        ProductVariant $variant,
        VariantUnit $variantUnit,
        string $rawBarcode,
        BarcodeSymbology|string $symbology,
        bool $isPrimary = false,
        ?string $description = null,
        ?int $userId = null
    ): Barcode {
        if ((int) $variantUnit->variant_id !== (int) $variant->id || (int) $variantUnit->business_id !== (int) $variant->business_id) {
            throw new InvalidArgumentException('Variant unit does not belong to the specified variant.');
        }

        $validated = $this->validateFormat($rawBarcode, $symbology);

        if (! $this->isBarcodeAvailable($variant->business_id, $validated)) {
            throw new InvalidArgumentException("Barcode \"{$validated}\" is already in use or reserved.");
        }

        return DB::transaction(function () use ($variant, $variantUnit, $validated, $symbology, $isPrimary, $description, $userId): Barcode {
            if ($isPrimary) {
                Barcode::query()
                    ->where('business_id', $variant->business_id)
                    ->where('variant_id', $variant->id)
                    ->update(['is_primary' => false]);
            }

            return Barcode::create([
                'business_id' => $variant->business_id,
                'variant_id' => $variant->id,
                'variant_unit_id' => $variantUnit->id,
                'barcode' => $validated,
                'symbology' => $symbology instanceof BarcodeSymbology ? $symbology->value : $symbology,
                'source' => 'manufacturer',
                'is_primary' => $isPrimary,
                'status' => CategoryStatus::Active->value,
                'description' => $description,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);
        });
    }

    protected function validateGtin(string $code, int $length, string $label): void
    {
        if (! preg_match('/^\d{'.$length.'}$/', $code)) {
            throw new InvalidArgumentException("{$label} must be exactly {$length} digits.");
        }

        $digits = array_map('intval', str_split($code));
        $check = array_pop($digits);
        $sum = 0;
        $reversed = array_reverse($digits);
        foreach ($reversed as $i => $d) {
            $sum += $d * ($i % 2 === 0 ? 3 : 1);
        }
        $expected = (10 - ($sum % 10)) % 10;

        if ($check !== $expected) {
            throw new InvalidArgumentException("Invalid {$label} check digit.");
        }
    }

    protected function validateCode128(string $code): void
    {
        if (! preg_match('/^[\x20-\x7E]+$/', $code)) {
            throw new InvalidArgumentException('Code 128 supports printable ASCII characters only.');
        }
    }
}
