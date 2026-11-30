<?php

namespace Modules\Grocery\Actions\Unit;

use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Unit;

class CreateUnitAction
{
    public function execute(int $businessId, array $data, ?int $userId = null): Unit
    {
        $allowDecimal = (bool) ($data['allow_decimal'] ?? false);
        $decimalPrecision = $allowDecimal
            ? max(0, min(4, (int) ($data['decimal_precision'] ?? 2)))
            : 0;

        $code = ! empty($data['code'])
            ? strtoupper(trim((string) $data['code']))
            : $this->generateUniqueCode($businessId);

        return Unit::create([
            'business_id' => $businessId,
            'name' => trim((string) $data['name']),
            'name_bn' => isset($data['name_bn']) && $data['name_bn'] !== '' ? trim((string) $data['name_bn']) : null,
            'short_name' => trim((string) $data['short_name']),
            'short_name_bn' => isset($data['short_name_bn']) && $data['short_name_bn'] !== '' ? trim((string) $data['short_name_bn']) : null,
            'code' => $code,
            'unit_type' => $data['unit_type'] ?? 'count',
            'allow_decimal' => $allowDecimal,
            'decimal_precision' => $decimalPrecision,
            'is_base_unit' => (bool) ($data['is_base_unit'] ?? false),
            'description' => isset($data['description']) && $data['description'] !== '' ? trim((string) $data['description']) : null,
            'color' => $data['color'] ?? 'emerald',
            'status' => $data['status'] ?? CategoryStatus::Active->value,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            'created_by' => $userId,
            'updated_by' => $userId,
        ]);
    }

    protected function generateUniqueCode(int $businessId): string
    {
        $count = Unit::withTrashed()
            ->where('business_id', $businessId)
            ->count();

        $sequence = $count + 1;

        do {
            $code = 'UNIT-'.str_pad((string) $sequence, 3, '0', STR_PAD_LEFT);
            $exists = Unit::withTrashed()
                ->where('business_id', $businessId)
                ->where('code', $code)
                ->exists();
            $sequence++;
        } while ($exists);

        return $code;
    }
}
