<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\CashbookTransaction;

class CashbookService
{
    public function recordMoneyIn(int $businessId, int $userId, array $data): CashbookTransaction
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $account = DB::table('grocery_financial_accounts')
                ->where('business_id', $businessId)
                ->where('id', (int) $data['financial_account_id'])
                ->lockForUpdate()
                ->first();

            if (!$account) {
                throw ValidationException::withMessages(['financial_account_id' => 'Financial account not found.']);
            }

            $amount = round((float) $data['amount'], 2);
            if ($amount <= 0) {
                throw ValidationException::withMessages(['amount' => 'Amount must be greater than zero.']);
            }

            $before = round((float) $account->current_balance, 2);
            $after = round($before + $amount, 2);

            DB::table('grocery_financial_accounts')
                ->where('id', $account->id)
                ->update(['current_balance' => $after, 'updated_at' => now()]);

            return CashbookTransaction::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'financial_account_id' => $account->id,
                'transaction_ref' => 'CBK-IN-' . now('Asia/Dhaka')->format('YmdHis') . '-' . random_int(10, 99),
                'transaction_type' => 'money_in',
                'classification' => $data['classification'] ?? 'owner_capital',
                'direction' => 'in',
                'amount' => $amount,
                'fee_amount' => 0,
                'balance_before' => $before,
                'balance_after' => $after,
                'counterparty_name' => $data['counterparty_name'] ?? null,
                'external_ref' => $data['external_ref'] ?? null,
                'status' => 'posted',
                'notes' => $data['notes'] ?? null,
                'transaction_date' => $data['transaction_date'] ?? now('Asia/Dhaka')->toDateString(),
                'created_by' => $userId,
            ]);
        });
    }

    public function recordMoneyOut(int $businessId, int $userId, array $data): CashbookTransaction
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $account = DB::table('grocery_financial_accounts')
                ->where('business_id', $businessId)
                ->where('id', (int) $data['financial_account_id'])
                ->lockForUpdate()
                ->first();

            if (!$account) {
                throw ValidationException::withMessages(['financial_account_id' => 'Financial account not found.']);
            }

            $amount = round((float) $data['amount'], 2);
            if ($amount <= 0) {
                throw ValidationException::withMessages(['amount' => 'Amount must be greater than zero.']);
            }

            $before = round((float) $account->current_balance, 2);
            if ($amount > $before) {
                throw ValidationException::withMessages(['amount' => 'Insufficient funds in selected account.']);
            }

            $after = round($before - $amount, 2);

            DB::table('grocery_financial_accounts')
                ->where('id', $account->id)
                ->update(['current_balance' => $after, 'updated_at' => now()]);

            return CashbookTransaction::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'financial_account_id' => $account->id,
                'transaction_ref' => 'CBK-OUT-' . now('Asia/Dhaka')->format('YmdHis') . '-' . random_int(10, 99),
                'transaction_type' => 'money_out',
                'classification' => $data['classification'] ?? 'owner_withdrawal',
                'direction' => 'out',
                'amount' => $amount,
                'fee_amount' => 0,
                'balance_before' => $before,
                'balance_after' => $after,
                'counterparty_name' => $data['counterparty_name'] ?? null,
                'external_ref' => $data['external_ref'] ?? null,
                'status' => 'posted',
                'notes' => $data['notes'] ?? null,
                'transaction_date' => $data['transaction_date'] ?? now('Asia/Dhaka')->toDateString(),
                'created_by' => $userId,
            ]);
        });
    }

    public function transferFunds(int $businessId, int $userId, array $data): array
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $sourceId = (int) $data['source_account_id'];
            $destId = (int) $data['destination_account_id'];

            if ($sourceId === $destId) {
                throw ValidationException::withMessages(['destination_account_id' => 'Source and destination accounts must be different.']);
            }

            $source = DB::table('grocery_financial_accounts')
                ->where('business_id', $businessId)
                ->where('id', $sourceId)
                ->lockForUpdate()
                ->first();

            $dest = DB::table('grocery_financial_accounts')
                ->where('business_id', $businessId)
                ->where('id', $destId)
                ->lockForUpdate()
                ->first();

            if (!$source || !$dest) {
                throw ValidationException::withMessages(['source_account_id' => 'Invalid source or destination account.']);
            }

            $amount = round((float) $data['amount'], 2);
            $fee = round((float) ($data['fee_amount'] ?? 0), 2);

            if ($amount <= 0 || $fee < 0) {
                throw ValidationException::withMessages(['amount' => 'Transfer amount must be positive.']);
            }

            $totalSourceDeduction = round($amount + $fee, 2);
            $sourceBefore = round((float) $source->current_balance, 2);
            if ($totalSourceDeduction > $sourceBefore) {
                throw ValidationException::withMessages(['amount' => 'Insufficient funds in source account for transfer and fee.']);
            }

            $sourceAfter = round($sourceBefore - $totalSourceDeduction, 2);
            $destBefore = round((float) $dest->current_balance, 2);
            $destAfter = round($destBefore + $amount, 2);

            DB::table('grocery_financial_accounts')
                ->where('id', $source->id)
                ->update(['current_balance' => $sourceAfter, 'updated_at' => now()]);

            DB::table('grocery_financial_accounts')
                ->where('id', $dest->id)
                ->update(['current_balance' => $destAfter, 'updated_at' => now()]);

            $groupRef = 'TRF-' . now('Asia/Dhaka')->format('YmdHis') . '-' . random_int(10, 99);
            $txDate = $data['transaction_date'] ?? now('Asia/Dhaka')->toDateString();

            $outTx = CashbookTransaction::create([
                'business_id' => $businessId,
                'financial_account_id' => $source->id,
                'transaction_ref' => $groupRef . '-OUT',
                'transaction_type' => 'transfer_out',
                'classification' => 'internal_transfer',
                'direction' => 'out',
                'amount' => $amount,
                'fee_amount' => $fee,
                'balance_before' => $sourceBefore,
                'balance_after' => $sourceAfter,
                'counterparty_name' => $dest->name,
                'transfer_group_ref' => $groupRef,
                'status' => 'posted',
                'notes' => $data['notes'] ?? null,
                'transaction_date' => $txDate,
                'created_by' => $userId,
            ]);

            $inTx = CashbookTransaction::create([
                'business_id' => $businessId,
                'financial_account_id' => $dest->id,
                'transaction_ref' => $groupRef . '-IN',
                'transaction_type' => 'transfer_in',
                'classification' => 'internal_transfer',
                'direction' => 'in',
                'amount' => $amount,
                'fee_amount' => 0,
                'balance_before' => $destBefore,
                'balance_after' => $destAfter,
                'counterparty_name' => $source->name,
                'transfer_group_ref' => $groupRef,
                'status' => 'posted',
                'notes' => $data['notes'] ?? null,
                'transaction_date' => $txDate,
                'created_by' => $userId,
            ]);

            return ['out' => $outTx, 'in' => $inTx];
        });
    }

    public function initializeOpeningBalance(int $businessId, int $userId, array $data): CashbookTransaction
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $account = DB::table('grocery_financial_accounts')
                ->where('business_id', $businessId)
                ->where('id', (int) $data['financial_account_id'])
                ->lockForUpdate()
                ->first();

            if (!$account) {
                throw ValidationException::withMessages(['financial_account_id' => 'Financial account not found.']);
            }

            $alreadyInitialized = CashbookTransaction::query()
                ->where('business_id', $businessId)
                ->where('financial_account_id', $account->id)
                ->where('transaction_type', 'opening_balance')
                ->where('status', 'posted')
                ->exists();

            if ($alreadyInitialized) {
                throw ValidationException::withMessages(['financial_account_id' => 'Opening balance already initialized for this account.']);
            }

            $amount = round((float) $data['amount'], 2);
            if ($amount < 0) {
                throw ValidationException::withMessages(['amount' => 'Opening balance cannot be negative.']);
            }

            $before = round((float) $account->current_balance, 2);
            $after = round($before + $amount, 2);

            DB::table('grocery_financial_accounts')
                ->where('id', $account->id)
                ->update(['current_balance' => $after, 'updated_at' => now()]);

            return CashbookTransaction::create([
                'business_id' => $businessId,
                'financial_account_id' => $account->id,
                'transaction_ref' => 'OPN-' . now('Asia/Dhaka')->format('YmdHis') . '-' . random_int(10, 99),
                'transaction_type' => 'opening_balance',
                'classification' => 'opening_balance',
                'direction' => 'in',
                'amount' => $amount,
                'fee_amount' => 0,
                'balance_before' => $before,
                'balance_after' => $after,
                'status' => 'posted',
                'notes' => $data['notes'] ?? null,
                'transaction_date' => $data['transaction_date'] ?? now('Asia/Dhaka')->toDateString(),
                'created_by' => $userId,
            ]);
        });
    }
}
