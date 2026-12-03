<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\DamageReport;
use Modules\Grocery\Models\DamageReportAuditLog;
use Modules\Grocery\Models\DamageReportLine;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;

class DamagedStockService
{
    public const SCALE = 6;

    /**
     * Create an editable draft damage report (non-posting: zero stock/financial impact).
     *
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $userId, array $data): DamageReport
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            if (! empty($data['idempotency_key'])) {
                $existing = DamageReport::query()
                    ->where('business_id', $businessId)
                    ->where('idempotency_key', $data['idempotency_key'])
                    ->first();
                if ($existing) {
                    return $existing->load('lines');
                }
            }

            $seq = (int) DamageReport::query()->where('business_id', $businessId)->lockForUpdate()->count() + 1;
            $damageNumber = 'DMG-' . str_pad((string) $seq, 6, '0', STR_PAD_LEFT);

            $report = DamageReport::query()->create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => (int) $data['warehouse_id'],
                'damage_number' => $damageNumber,
                'report_date' => $data['report_date'] ?? now('Asia/Dhaka'),
                'discovery_date' => $data['discovery_date'] ?? now('Asia/Dhaka'),
                'source_type' => $data['source_type'] ?? 'warehouse_storage',
                'source_id' => $data['source_id'] ?? null,
                'source_reference' => $data['source_reference'] ?? null,
                'document_status' => 'draft',
                'disposition_status' => 'awaiting_inspection',
                'notes' => $data['notes'] ?? null,
                'reported_by' => $userId,
                'version' => 1,
                'idempotency_key' => $data['idempotency_key'] ?? null,
            ]);

            $totalCarrying = '0.0000';
            $hasUnknown = false;

            foreach ($data['lines'] as $lineData) {
                $variant = ProductVariant::query()->where('business_id', $businessId)->findOrFail((int) $lineData['variant_id']);
                $entered = number_format((float) $lineData['entered_quantity'], self::SCALE, '.', '');
                $factor = number_format((float) ($lineData['conversion_factor'] ?? 1), self::SCALE, '.', '');
                $baseQty = bcmul($entered, $factor, self::SCALE);

                $bal = StockBalance::query()
                    ->where('business_id', $businessId)
                    ->where('warehouse_id', (int) $data['warehouse_id'])
                    ->where('variant_id', $variant->id)
                    ->first();

                $unitCost = $lineData['unit_cost'] ?? $bal?->average_cost ?? null;
                if ($unitCost === null || (float) $unitCost <= 0) {
                    $hasUnknown = true;
                    $carryingValue = '0.0000';
                } else {
                    $unitCost = number_format((float) $unitCost, self::SCALE, '.', '');
                    $carryingValue = bcmul($baseQty, $unitCost, 4);
                }

                $totalCarrying = bcadd($totalCarrying, $carryingValue, 4);

                DamageReportLine::query()->create([
                    'business_id' => $businessId,
                    'damage_report_id' => $report->id,
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'unit_id' => $lineData['unit_id'] ?? $variant->base_unit_id,
                    'batch_id' => $lineData['batch_id'] ?? null,
                    'damage_reason_id' => $lineData['damage_reason_id'] ?? null,
                    'entered_quantity' => $entered,
                    'conversion_factor' => $factor,
                    'base_quantity' => $baseQty,
                    'severity' => $lineData['severity'] ?? 'moderate',
                    'disposition' => $lineData['disposition'] ?? 'awaiting_inspection',
                    'is_existing_restricted_stock' => (bool) ($lineData['is_existing_restricted_stock'] ?? false),
                    'is_recovery_eligible' => (bool) ($lineData['is_recovery_eligible'] ?? false),
                    'unit_cost' => $unitCost,
                    'carrying_value' => $carryingValue,
                    'notes' => $lineData['notes'] ?? null,
                ]);
            }

            $report->update([
                'total_carrying_value' => $totalCarrying,
                'has_unknown_cost' => $hasUnknown,
            ]);

            $this->log($report, $userId, 'created_draft');

            return $report->fresh('lines');
        });
    }

    /**
     * Report & Quarantine: moves saleable stock into RestrictedStockBalance ('damaged')
     * while preserving total physical stock.
     */
    public function quarantine(DamageReport $report, int $userId): DamageReport
    {
        return DB::transaction(function () use ($report, $userId) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();
            if ($locked->document_status === 'quarantined') {
                return $locked->load('lines');
            }
            if (! in_array($locked->document_status, ['draft', 'reported'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft or reported damage records can be quarantined.']);
            }

            foreach ($locked->lines as $line) {
                if ($line->is_existing_restricted_stock) {
                    $line->update(['disposition' => 'quarantined']);
                    continue;
                }

                $bal = StockBalance::query()
                    ->where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->where('variant_id', $line->variant_id)
                    ->lockForUpdate()
                    ->first();

                $saleable = $bal ? (string) $bal->quantity_on_hand : '0.000000';
                if (bccomp($saleable, (string) $line->base_quantity, self::SCALE) < 0) {
                    throw ValidationException::withMessages([
                        'quantity' => "Insufficient saleable stock for variant #{$line->variant_id} (available: {$saleable}, requested: {$line->base_quantity}).",
                    ]);
                }

                // Move from saleable StockBalance into RestrictedStockBalance ('damaged')
                $bal->update([
                    'quantity_on_hand' => bcsub($saleable, (string) $line->base_quantity, self::SCALE),
                ]);

                $restricted = RestrictedStockBalance::query()
                    ->where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->where('variant_id', $line->variant_id)
                    ->where('condition_type', 'damaged')
                    ->lockForUpdate()
                    ->first();

                if ($restricted) {
                    $restricted->update([
                        'quantity' => bcadd((string) $restricted->quantity, (string) $line->base_quantity, self::SCALE),
                        'impaired_cost_total' => bcadd((string) $restricted->impaired_cost_total, (string) $line->carrying_value, 4),
                    ]);
                } else {
                    RestrictedStockBalance::query()->create([
                        'business_id' => $locked->business_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'variant_id' => $line->variant_id,
                        'condition_type' => 'damaged',
                        'quantity' => $line->base_quantity,
                        'impaired_cost_total' => $line->carrying_value,
                    ]);
                }

                $line->update(['disposition' => 'quarantined']);
            }

            $locked->update([
                'document_status' => 'quarantined',
                'disposition_status' => 'quarantined',
                'version' => $locked->version + 1,
            ]);

            $this->log($locked, $userId, 'quarantined');

            return $locked->fresh('lines');
        });
    }

    /**
     * Record inspection findings & verified quantities.
     *
     * @param  array<string, mixed>  $data
     */
    public function inspect(DamageReport $report, int $userId, array $data): DamageReport
    {
        return DB::transaction(function () use ($report, $userId, $data) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();

            foreach ($data['lines'] ?? [] as $lineInput) {
                $line = $locked->lines()->findOrFail((int) $lineInput['id']);
                $line->update([
                    'verified_quantity' => number_format((float) $lineInput['verified_quantity'], self::SCALE, '.', ''),
                    'severity' => $lineInput['severity'] ?? $line->severity,
                    'is_recovery_eligible' => (bool) ($lineInput['is_recovery_eligible'] ?? $line->is_recovery_eligible),
                ]);
            }

            $locked->update([
                'document_status' => 'inspected',
                'inspection_findings' => $data['inspection_findings'] ?? $locked->inspection_findings,
                'inspected_by' => $userId,
                'inspected_at' => now('Asia/Dhaka'),
                'version' => $locked->version + 1,
            ]);

            $this->log($locked, $userId, 'inspected', $data['inspection_findings'] ?? null);

            return $locked->fresh('lines');
        });
    }

    /**
     * Approve disposition for the current document version.
     */
    public function approve(DamageReport $report, int $userId): DamageReport
    {
        return DB::transaction(function () use ($report, $userId) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();
            $locked->update([
                'document_status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now('Asia/Dhaka'),
            ]);
            $this->log($locked, $userId, 'approved');

            return $locked->fresh('lines');
        });
    }

    /**
     * Recover verified damaged stock back to saleable inventory.
     */
    public function recover(DamageReport $report, int $lineId, float $quantity, int $userId): DamageReport
    {
        return DB::transaction(function () use ($report, $lineId, $quantity, $userId) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();
            $line = $locked->lines()->lockForUpdate()->findOrFail($lineId);

            $qty = number_format($quantity, self::SCALE, '.', '');
            if (bccomp($qty, $line->unresolved_quantity, self::SCALE) > 0) {
                throw ValidationException::withMessages(['quantity' => 'Recovery quantity exceeds unresolved damaged quantity.']);
            }

            $bal = StockBalance::query()
                ->where('business_id', $locked->business_id)
                ->where('warehouse_id', $locked->warehouse_id)
                ->where('variant_id', $line->variant_id)
                ->lockForUpdate()
                ->firstOrFail();

            $bal->update([
                'quantity_on_hand' => bcadd((string) $bal->quantity_on_hand, $qty, self::SCALE),
            ]);

            $this->deductRestricted($locked->business_id, $locked->warehouse_id, $line->variant_id, $qty);

            $line->update([
                'recovered_quantity' => bcadd((string) $line->recovered_quantity, $qty, self::SCALE),
                'disposition' => bccomp($line->unresolved_quantity, $qty, self::SCALE) === 0 ? 'recovered' : $line->disposition,
            ]);

            $this->refreshHeaderStatus($locked);
            $this->log($locked, $userId, 'recovered', "Recovered {$qty} base units on line #{$line->id}");

            return $locked->fresh('lines');
        });
    }

    /**
     * Return damaged stock to supplier (deducts physical & restricted stock).
     */
    public function returnToSupplier(DamageReport $report, int $lineId, float $quantity, int $userId, ?int $purchaseReturnId = null): DamageReport
    {
        return DB::transaction(function () use ($report, $lineId, $quantity, $userId, $purchaseReturnId) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();
            $line = $locked->lines()->lockForUpdate()->findOrFail($lineId);

            $qty = number_format($quantity, self::SCALE, '.', '');
            if (bccomp($qty, $line->unresolved_quantity, self::SCALE) > 0) {
                throw ValidationException::withMessages(['quantity' => 'Return quantity exceeds unresolved damaged quantity.']);
            }

            $this->deductRestricted($locked->business_id, $locked->warehouse_id, $line->variant_id, $qty);

            $line->update([
                'supplier_returned_quantity' => bcadd((string) $line->supplier_returned_quantity, $qty, self::SCALE),
                'purchase_return_id' => $purchaseReturnId ?? $line->purchase_return_id,
                'disposition' => bccomp($line->unresolved_quantity, $qty, self::SCALE) === 0 ? 'returned_to_supplier' : $line->disposition,
            ]);

            $this->refreshHeaderStatus($locked);
            $this->log($locked, $userId, 'returned_to_supplier', "Returned {$qty} base units to supplier");

            return $locked->fresh('lines');
        });
    }

    /**
     * Authorized permanent write-off: deducts physical & restricted stock and records loss value.
     */
    public function writeOff(DamageReport $report, int $lineId, float $quantity, int $userId): DamageReport
    {
        return DB::transaction(function () use ($report, $lineId, $quantity, $userId) {
            $locked = DamageReport::query()->where('id', $report->id)->lockForUpdate()->firstOrFail();
            $line = $locked->lines()->lockForUpdate()->findOrFail($lineId);

            $qty = number_format($quantity, self::SCALE, '.', '');
            if (bccomp($qty, $line->unresolved_quantity, self::SCALE) > 0) {
                throw ValidationException::withMessages(['quantity' => 'Write-off quantity exceeds unresolved damaged quantity.']);
            }

            $this->deductRestricted($locked->business_id, $locked->warehouse_id, $line->variant_id, $qty);

            $lossValue = $line->unit_cost !== null ? bcmul($qty, (string) $line->unit_cost, 4) : '0.0000';

            $line->update([
                'written_off_quantity' => bcadd((string) $line->written_off_quantity, $qty, self::SCALE),
                'written_off_value' => bcadd((string) $line->written_off_value, $lossValue, 4),
                'disposition' => bccomp($line->unresolved_quantity, $qty, self::SCALE) === 0 ? 'written_off' : $line->disposition,
            ]);

            $locked->update([
                'total_written_off_value' => bcadd((string) $locked->total_written_off_value, $lossValue, 4),
            ]);

            $this->refreshHeaderStatus($locked);
            $this->log($locked, $userId, 'written_off', "Wrote off {$qty} base units (Loss: {$lossValue})");

            return $locked->fresh('lines');
        });
    }

    protected function deductRestricted(int $businessId, int $warehouseId, int $variantId, string $qty): void
    {
        $restricted = RestrictedStockBalance::query()
            ->where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->where('variant_id', $variantId)
            ->where('condition_type', 'damaged')
            ->lockForUpdate()
            ->first();

        if ($restricted) {
            $newQty = bcsub((string) $restricted->quantity, $qty, self::SCALE);
            $restricted->update(['quantity' => bccomp($newQty, '0', self::SCALE) < 0 ? '0.000000' : $newQty]);
        }
    }

    protected function refreshHeaderStatus(DamageReport $report): void
    {
        $report->load('lines');
        $anyUnresolved = $report->lines->contains(fn ($l) => (float) $l->unresolved_quantity > 0);
        if (! $anyUnresolved) {
            $report->update([
                'document_status' => 'closed',
                'disposition_status' => 'resolved',
            ]);
        }
    }

    protected function log(DamageReport $report, int $actorId, string $event, ?string $notes = null): void
    {
        DamageReportAuditLog::query()->create([
            'business_id' => $report->business_id,
            'damage_report_id' => $report->id,
            'actor_id' => $actorId,
            'event' => $event,
            'notes' => $notes,
        ]);
    }
}
