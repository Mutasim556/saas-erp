<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\CashCount;
use Modules\Grocery\Models\CashierShift;
use Modules\Grocery\Models\CashRegister;
use Modules\Grocery\Models\CashRegisterMovement;
use Modules\Grocery\Models\FinancialAccountTransaction;

class CashRegisterService
{
    public function openShift(int $businessId, int $userId, array $data): CashierShift
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $register = CashRegister::query()
                ->where('business_id', $businessId)
                ->lockForUpdate()
                ->findOrFail((int) $data['cash_register_id']);

            if (array_key_exists('expected_shop_id', $data) && $register->shop_id !== $data['expected_shop_id']) {
                throw ValidationException::withMessages(['cash_register_id' => 'The register shop changed. Select it again.']);
            }

            if (!$register->is_active || $register->status === 'inactive') {
                throw ValidationException::withMessages(['cash_register_id' => 'This cash register is inactive.']);
            }

            $existingOpen = CashierShift::query()
                ->where('cash_register_id', $register->id)
                ->whereIn('status', ['open', 'closing'])
                ->exists();

            if ($existingOpen) {
                throw ValidationException::withMessages(['cash_register_id' => 'This register already has an active open shift.']);
            }

            $openingCash = $this->countedAmount($data['opening_cash'] ?? 0, $data['denominations'] ?? null, 'opening_cash');

            $shiftRef = 'SHF-' . Str::ulid();

            $shift = CashierShift::create([
                'business_id' => $businessId,
                'shop_id' => $register->shop_id,
                'cash_register_id' => $register->id,
                'cashier_id' => $userId,
                'shift_ref' => $shiftRef,
                'status' => 'open',
                'reconciliation_status' => 'pending',
                'opening_cash' => $openingCash,
                'opening_source' => $data['opening_source'] ?? 'carried_forward',
                'cash_in_total' => 0,
                'cash_out_total' => 0,
                'expected_closing_cash' => $openingCash,
                'opened_at' => now('Asia/Dhaka'),
                'notes' => $data['notes'] ?? null,
            ]);

            $register->update(['status' => 'open']);

            if (!empty($data['denominations'])) {
                CashCount::create([
                    'business_id' => $businessId,
                    'shift_id' => $shift->id,
                    'cash_register_id' => $register->id,
                    'count_type' => 'opening',
                    'counted_total' => $openingCash,
                    'expected_total' => $openingCash,
                    'difference_amount' => 0,
                    'denominations_json' => $data['denominations'],
                    'is_blind' => false,
                    'counted_by' => $userId,
                    'counted_at' => now('Asia/Dhaka'),
                ]);
            }

            return $shift;
        });
    }

    public function recordCashMovement(CashierShift $shift, int $userId, string $direction, array $data): CashRegisterMovement
    {
        return DB::transaction(function () use ($shift, $userId, $direction, $data) {
            $locked = CashierShift::query()->lockForUpdate()->findOrFail($shift->id);

            if ($locked->status !== 'open' || (int) $locked->cashier_id !== $userId) {
                throw ValidationException::withMessages(['status' => 'Cash movements can only be recorded on an open shift.']);
            }

            $amount = $this->amount($data['amount'], 'amount');
            $reference = $data['movement_ref'] ?? null;
            $existing = $reference === null ? null : $locked->movements()->where('movement_ref', $reference)->first();
            if ($existing) {
                if ($existing->amount !== $amount || $existing->direction !== $direction ||
                    $existing->reason !== ($data['reason'] ?? null)) {
                    throw ValidationException::withMessages(['amount' => 'This movement reference is already posted with different details.']);
                }

                return $existing;
            }

            if (bccomp($amount, '0', 2) <= 0) {
                throw ValidationException::withMessages(['amount' => 'Amount must be greater than zero.']);
            }

            if ($direction === 'out' && bccomp($amount, $locked->expected_closing_cash, 2) > 0) {
                throw ValidationException::withMessages(['amount' => 'Insufficient expected drawer cash for this outflow.']);
            }

            $newCashIn = $direction === 'in'
                ? bcadd($locked->cash_in_total, $amount, 2)
                : $locked->cash_in_total;

            $newCashOut = $direction === 'out'
                ? bcadd($locked->cash_out_total, $amount, 2)
                : $locked->cash_out_total;

            $newExpected = bcsub(bcadd($locked->opening_cash, $newCashIn, 2), $newCashOut, 2);

            $locked->update([
                'cash_in_total' => $newCashIn,
                'cash_out_total' => $newCashOut,
                'expected_closing_cash' => $newExpected,
            ]);

            $movement = CashRegisterMovement::create([
                'business_id' => $locked->business_id,
                'shop_id' => $locked->shop_id,
                'cash_register_id' => $locked->cash_register_id,
                'shift_id' => $locked->id,
                'movement_ref' => $reference ?? ('MOV-' . Str::ulid()),
                'movement_type' => $data['movement_type'] ?? ($direction === 'in' ? 'cash_in' : 'cash_out'),
                'amount' => $amount,
                'direction' => $direction,
                'running_balance' => $newExpected,
                'source_account_id' => $data['source_account_id'] ?? null,
                'destination_account_id' => $data['destination_account_id'] ?? null,
                'reason' => $data['reason'] ?? null,
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
                'movement_at' => now('Asia/Dhaka'),
            ]);

            return $movement;
        });
    }

    public function recordCount(CashierShift $shift, int $userId, array $data): CashCount
    {
        return DB::transaction(function () use ($shift, $userId, $data) {
            $locked = CashierShift::query()->lockForUpdate()->findOrFail($shift->id);

            return $this->saveCount($locked, $userId, $data, 'interim');
        });
    }

    private function saveCount(CashierShift $shift, int $userId, array $data, string $type): CashCount
    {
        if ($shift->status !== 'open' || (int) $shift->cashier_id !== $userId) {
            throw ValidationException::withMessages(['status' => 'Only the assigned cashier can count an open shift.']);
        }

        $counted = $this->countedAmount($data['counted_total'], $data['denominations'] ?? null, 'counted_total');
        $expected = $shift->expected_closing_cash;
        $diff = bcsub($counted, $expected, 2);

        return CashCount::create([
            'business_id' => $shift->business_id,
            'shift_id' => $shift->id,
            'cash_register_id' => $shift->cash_register_id,
            'count_type' => $type,
            'counted_total' => $counted,
            'expected_total' => $expected,
            'difference_amount' => $diff,
            'denominations_json' => $data['denominations'] ?? null,
            'is_blind' => (bool) ($data['is_blind'] ?? false),
            'counted_by' => $userId,
            'counted_at' => now('Asia/Dhaka'),
            'notes' => $data['notes'] ?? null,
        ]);
    }

    public function closeShift(CashierShift $shift, int $userId, array $data): CashierShift
    {
        return DB::transaction(function () use ($shift, $userId, $data) {
            $register = CashRegister::query()->lockForUpdate()->findOrFail($shift->cash_register_id);
            $locked = CashierShift::query()->lockForUpdate()->findOrFail($shift->id);

            if ($locked->status !== 'open' || (int) $locked->cashier_id !== $userId) {
                throw ValidationException::withMessages(['status' => 'Only the assigned cashier can close an open shift.']);
            }

            $counted = $this->amount($data['counted_closing_cash'], 'counted_closing_cash');
            $expected = $locked->expected_closing_cash;
            $diff = bcsub($counted, $expected, 2);

            $reconStatus = 'balanced';
            if (bccomp($diff, '0', 2) < 0) {
                $reconStatus = 'shortage';
            } elseif (bccomp($diff, '0', 2) > 0) {
                $reconStatus = 'overage';
            }

            $this->saveCount($locked, $userId, [
                'counted_total' => $counted,
                'denominations' => $data['denominations'] ?? null,
                'notes' => $data['notes'] ?? null,
            ], 'closing');

            $locked->update([
                'status' => 'closed',
                'reconciliation_status' => $reconStatus,
                'counted_closing_cash' => $counted,
                'difference_amount' => $diff,
                'closing_disposition' => $data['closing_disposition'] ?? 'retain_float',
                'closed_at' => now('Asia/Dhaka'),
                'approved_by' => null,
                'approved_at' => null,
                'notes' => $data['notes'] ?? $locked->notes,
            ]);

            $register->update(['status' => $register->is_active ? 'available' : 'inactive']);

            return $locked->fresh();
        });
    }
    public function approveVariance(CashierShift $shift, int $approverId): void
    {
        DB::transaction(function () use ($shift, $approverId) {
            $locked = CashierShift::query()->lockForUpdate()->findOrFail($shift->id);
            $isOwner = DB::table('business_users')->where([
                'business_id' => $locked->business_id,
                'user_id' => $approverId,
                'role' => 'owner',
                'status' => 'active',
            ])->exists();
            abort_unless($isOwner && (int) $locked->cashier_id !== $approverId, 403);

            if ($locked->status !== 'closed' || $locked->approved_at ||
                !in_array($locked->reconciliation_status, ['shortage', 'overage'], true)) {
                throw ValidationException::withMessages(['status' => 'This shift has no variance awaiting approval.']);
            }

            $locked->update(['approved_by' => $approverId, 'approved_at' => now()]);
        });
    }

    public function attributePostedCash(FinancialAccountTransaction $transaction, ?int $shopId, string $type): void
    {
        if ($shopId === null) {
            return;
        }

        if (DB::transactionLevel() === 0) {
            throw new \LogicException('Cash attribution must run inside the financial posting transaction.');
        }

        $shifts = CashierShift::query()
            ->where('business_id', $transaction->business_id)
            ->where('shop_id', $shopId)
            ->where('cashier_id', $transaction->created_by)
            ->where('status', 'open')
            ->whereHas('register', fn ($register) => $register
                ->where('business_id', $transaction->business_id)
                ->where('shop_id', $shopId)
                ->where('financial_account_id', $transaction->financial_account_id))
            ->limit(2)
            ->lockForUpdate()
            ->get();

        if ($shifts->count() > 1) {
            throw ValidationException::withMessages(['payment' => 'More than one open drawer matches this cash payment.']);
        }

        $shift = $shifts->first();
        if (!$shift) {
            return;
        }

        $signedAmount = $transaction->signed_amount;
        $direction = bccomp($signedAmount, '0', 2) < 0 ? 'out' : 'in';
        $this->recordCashMovement($shift, $transaction->created_by, $direction, [
            'amount' => $direction === 'out' ? ltrim($signedAmount, '-') : $signedAmount,
            'movement_ref' => 'ACCOUNT-TXN-' . $transaction->id,
            'movement_type' => $type,
            'source_account_id' => $direction === 'out' ? $transaction->financial_account_id : null,
            'destination_account_id' => $direction === 'in' ? $transaction->financial_account_id : null,
            'reason' => $transaction->notes,
        ]);
    }

    private function countedAmount(int|float|string $amount, ?array $denominations, string $field): string
    {
        $counted = $this->amount($amount, $field);
        if (!$denominations) {
            return $counted;
        }

        $valid = ['1000', '500', '200', '100', '50', '20', '10', '5', '2', '1', '0.5', '0.25', '0.1', '0.05', '0.01'];
        $total = '0.00';
        foreach ($denominations as $denomination => $count) {
            if (!in_array((string) $denomination, $valid, true) || !is_scalar($count) ||
                !preg_match('/^\d{1,12}$/D', (string) $count)) {
                throw ValidationException::withMessages(['denominations' => 'Use supported BDT denominations and whole counts.']);
            }
            $total = bcadd($total, bcmul((string) $denomination, (string) $count, 2), 2);
        }
        if (bccomp($counted, $total, 2) !== 0) {
            throw ValidationException::withMessages([$field => 'The counted amount must match the denomination total.']);
        }

        return $counted;
    }

    private function amount(int|float|string $amount, string $field): string
    {
        $amount = (string) $amount;
        if (!preg_match('/^\d{1,13}(?:\.\d{1,2}0*|\.0+)?$/D', $amount)) {
            throw ValidationException::withMessages([$field => 'Enter a non-negative BDT amount in whole paisa.']);
        }

        return bcadd($amount, '0', 2);
    }
}
