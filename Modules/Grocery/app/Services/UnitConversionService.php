<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Collection;
use InvalidArgumentException;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;

class UnitConversionService
{
    public const INTERNAL_SCALE = 12;

    public const MAX_GRAPH_DEPTH = 6;

    public const MAX_QUANTITY = '1000000000000';

    public const COMPATIBLE_TYPES = [
        UnitType::Weight->value,
        UnitType::Volume->value,
        UnitType::Count->value,
        UnitType::Length->value,
    ];

    public function convert(int $businessId, int $fromUnitId, int $toUnitId, string $quantity): array
    {
        $normalizedQty = $this->normalizeQuantity($quantity);

        $fromUnit = Unit::query()->forBusiness($businessId)->find($fromUnitId);
        $toUnit = Unit::query()->forBusiness($businessId)->find($toUnitId);

        if (! $fromUnit || ! $toUnit) {
            throw new InvalidArgumentException('One or both measurement units do not belong to this business.');
        }

        if ($fromUnit->status !== CategoryStatus::Active || $toUnit->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Inactive or archived units cannot be used for conversions.');
        }

        if ($fromUnitId === $toUnitId) {
            return [
                'from_unit' => $fromUnit,
                'to_unit' => $toUnit,
                'input_quantity' => $normalizedQty,
                'converted_quantity' => $normalizedQty,
                'numerator' => '1',
                'denominator' => '1',
                'factor' => '1',
                'is_rounded' => false,
                'path' => [$fromUnit->short_name],
            ];
        }

        $resolution = $this->resolveConversion($businessId, $fromUnitId, $toUnitId);

        if (! $resolution) {
            throw new InvalidArgumentException(
                "No active conversion path exists between {$fromUnit->name} ({$fromUnit->short_name}) and {$toUnit->name} ({$toUnit->short_name})."
            );
        }

        $numerator = $resolution['numerator'];
        $denominator = $resolution['denominator'];

        $rawProduct = bcmul($normalizedQty, $numerator, self::INTERNAL_SCALE);
        $rawResult = bcdiv($rawProduct, $denominator, self::INTERNAL_SCALE);

        // Check if division is exact
        $reconstructed = bcmul($rawResult, $denominator, self::INTERNAL_SCALE);
        $isRounded = bccomp($reconstructed, $rawProduct, self::INTERNAL_SCALE) !== 0;

        $factor = bcdiv($numerator, $denominator, self::INTERNAL_SCALE);

        return [
            'from_unit' => $fromUnit,
            'to_unit' => $toUnit,
            'input_quantity' => $normalizedQty,
            'converted_quantity' => $this->trimDecimal($rawResult),
            'numerator' => $this->trimDecimal($numerator),
            'denominator' => $this->trimDecimal($denominator),
            'factor' => $this->trimDecimal($factor),
            'is_rounded' => $isRounded,
            'path' => $resolution['path'],
        ];
    }

    public function canConvert(int $businessId, int $fromUnitId, int $toUnitId): bool
    {
        if ($fromUnitId === $toUnitId) {
            return Unit::query()->forBusiness($businessId)->active()->where('id', $fromUnitId)->exists();
        }

        return $this->resolveConversion($businessId, $fromUnitId, $toUnitId) !== null;
    }

    public function resolveConversion(int $businessId, int $fromUnitId, int $toUnitId): ?array
    {
        $fromUnit = Unit::query()->forBusiness($businessId)->active()->find($fromUnitId);
        $toUnit = Unit::query()->forBusiness($businessId)->active()->find($toUnitId);

        if (! $fromUnit || ! $toUnit) {
            return null;
        }

        if (! $this->areUnitsCompatible($fromUnit, $toUnit)) {
            return null;
        }

        $conversions = UnitConversion::query()
            ->forBusiness($businessId)
            ->active()
            ->with(['fromUnit', 'toUnit'])
            ->get();

        // Build adjacency list
        $graph = [];
        foreach ($conversions as $conv) {
            if (! $conv->fromUnit || ! $conv->toUnit) {
                continue;
            }
            if ($conv->fromUnit->status !== CategoryStatus::Active || $conv->toUnit->status !== CategoryStatus::Active) {
                continue;
            }
            if (! $this->areUnitsCompatible($conv->fromUnit, $conv->toUnit)) {
                continue;
            }

            $graph[$conv->from_unit_id][] = [
                'to' => $conv->to_unit_id,
                'num' => $conv->numerator,
                'den' => $conv->denominator,
                'symbol' => $conv->toUnit->short_name,
            ];

            // Automatic reverse edge
            $graph[$conv->to_unit_id][] = [
                'to' => $conv->from_unit_id,
                'num' => $conv->denominator,
                'den' => $conv->numerator,
                'symbol' => $conv->fromUnit->short_name,
            ];
        }

        // BFS for shortest deterministic path
        $queue = [[
            'unit_id' => $fromUnitId,
            'num' => '1',
            'den' => '1',
            'path' => [$fromUnit->short_name],
            'depth' => 0,
        ]];
        $visited = [$fromUnitId => true];

        while (! empty($queue)) {
            $current = array_shift($queue);

            if ($current['depth'] >= self::MAX_GRAPH_DEPTH) {
                continue;
            }

            foreach ($graph[$current['unit_id']] ?? [] as $edge) {
                $nextId = $edge['to'];
                if (isset($visited[$nextId])) {
                    continue;
                }

                $nextNum = bcmul($current['num'], $edge['num'], self::INTERNAL_SCALE);
                $nextDen = bcmul($current['den'], $edge['den'], self::INTERNAL_SCALE);
                $nextPath = [...$current['path'], $edge['symbol']];

                if ($nextId === $toUnitId) {
                    return [
                        'numerator' => $nextNum,
                        'denominator' => $nextDen,
                        'path' => $nextPath,
                    ];
                }

                $visited[$nextId] = true;
                $queue[] = [
                    'unit_id' => $nextId,
                    'num' => $nextNum,
                    'den' => $nextDen,
                    'path' => $nextPath,
                    'depth' => $current['depth'] + 1,
                ];
            }
        }

        return null;
    }

    public function getAvailableTargetUnits(int $businessId, int $fromUnitId): Collection
    {
        $fromUnit = Unit::query()->forBusiness($businessId)->active()->find($fromUnitId);
        if (! $fromUnit) {
            return collect();
        }

        return Unit::query()
            ->forBusiness($businessId)
            ->active()
            ->where('unit_type', $fromUnit->unit_type->value)
            ->where('id', '!=', $fromUnitId)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->filter(fn (Unit $target) => $this->canConvert($businessId, $fromUnitId, $target->id))
            ->values();
    }

    public function areUnitsCompatible(Unit $a, Unit $b): bool
    {
        if ($a->unit_type !== $b->unit_type) {
            return false;
        }

        return in_array($a->unit_type->value, self::COMPATIBLE_TYPES, true);
    }

    public function normalizeQuantity(string $quantity): string
    {
        $trimmed = trim($quantity);

        if ($trimmed === '' || ! preg_match('/^\d+(\.\d+)?$/', $trimmed)) {
            throw new InvalidArgumentException('Quantity must be a valid non-negative decimal number.');
        }

        if (bccomp($trimmed, self::MAX_QUANTITY, self::INTERNAL_SCALE) > 0) {
            throw new InvalidArgumentException('Quantity exceeds the maximum supported numeric range.');
        }

        return $this->trimDecimal($trimmed);
    }

    public function trimDecimal(string $value): string
    {
        if (! str_contains($value, '.')) {
            return $value;
        }

        $trimmed = rtrim(rtrim($value, '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }
}
