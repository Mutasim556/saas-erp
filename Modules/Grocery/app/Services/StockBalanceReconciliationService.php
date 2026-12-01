<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;

class StockBalanceReconciliationService
{
    public const SCALE = 6;

    public function reconcile(int $businessId): array
    {
        return DB::transaction(function () use ($businessId): array {
            $movements = StockMovement::query()
                ->forBusiness($businessId)
                ->get(['variant_id', 'warehouse_id', 'direction', 'base_quantity']);

            $expected = [];
            foreach ($movements as $m) {
                $key = "{$m->variant_id}:{$m->warehouse_id}";
                if (! isset($expected[$key])) {
                    $expected[$key] = '0';
                }
                if ($m->direction === 'in') {
                    $expected[$key] = bcadd($expected[$key], (string) $m->base_quantity, self::SCALE);
                } else {
                    $expected[$key] = bcsub($expected[$key], (string) $m->base_quantity, self::SCALE);
                }
            }

            $balances = StockBalance::query()
                ->forBusiness($businessId)
                ->get()
                ->keyBy(fn ($b) => "{$b->variant_id}:{$b->warehouse_id}");

            $missingBalances = [];
            $mismatches = [];

            foreach ($expected as $key => $expQty) {
                if (! $balances->has($key)) {
                    $missingBalances[] = ['key' => $key, 'expected' => $expQty];

                    continue;
                }
                $actual = (string) $balances->get($key)->quantity_on_hand;
                if (bccomp($expQty, $actual, self::SCALE) !== 0) {
                    $mismatches[] = [
                        'key' => $key,
                        'expected' => $expQty,
                        'actual' => $actual,
                    ];
                }
            }

            return [
                'business_id' => $businessId,
                'checked_pairs' => count($expected),
                'missing_balances' => $missingBalances,
                'mismatches' => $mismatches,
                'is_consistent' => empty($missingBalances) && empty($mismatches),
            ];
        });
    }
}
