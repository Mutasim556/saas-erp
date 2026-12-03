<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Expense;
use Modules\Grocery\Models\ExpenseAllocation;
use Modules\Grocery\Models\ExpenseCategory;
use Modules\Grocery\Models\ExpenseLine;
use Modules\Grocery\Models\ExpensePayment;

class ExpenseService
{
    public function seedDefaultCategories(int $businessId, ?int $userId = null): void
    {
        if (ExpenseCategory::where('business_id', $businessId)->exists()) {
            return;
        }

        $defaults = [
            ['code' => 'RENT', 'name' => 'Rent & Property', 'name_bn' => 'ভাড়া ও সম্পত্তি', 'classification' => 'operating', 'color' => 'indigo'],
            ['code' => 'UTILITIES', 'name' => 'Electricity & Utilities', 'name_bn' => 'বিদ্যুৎ ও ইউটিলিটি', 'classification' => 'operating', 'color' => 'blue'],
            ['code' => 'EMPLOYEE', 'name' => 'Employee Expenses', 'name_bn' => 'কর্মচারী ব্যয়', 'classification' => 'employee', 'color' => 'emerald'],
            ['code' => 'TRANSPORT', 'name' => 'Transportation & Delivery', 'name_bn' => 'পরিবহন ও ডেলিভারি', 'classification' => 'selling_distribution', 'color' => 'amber'],
            ['code' => 'PACKAGING', 'name' => 'Packaging & Consumables', 'name_bn' => 'প্যাকেজিং ও উপকরণ', 'classification' => 'warehouse', 'color' => 'violet'],
            ['code' => 'MAINTENANCE', 'name' => 'Maintenance & Repairs', 'name_bn' => 'রক্ষণাবেক্ষণ ও মেরামত', 'classification' => 'operating', 'color' => 'rose'],
            ['code' => 'OFFICE', 'name' => 'Office & Administration', 'name_bn' => 'অফিস ও প্রশাসন', 'classification' => 'administrative', 'color' => 'slate'],
            ['code' => 'MARKETING', 'name' => 'Marketing & Promotion', 'name_bn' => 'মার্কেটিং ও প্রচার', 'classification' => 'selling_distribution', 'color' => 'indigo'],
            ['code' => 'BANKING', 'name' => 'Banking & Payment Charges', 'name_bn' => 'ব্যাংকিং ও পেমেন্ট চার্জ', 'classification' => 'financial', 'color' => 'blue'],
            ['code' => 'CLEANING', 'name' => 'Cleaning & Sanitation', 'name_bn' => 'পরিচ্ছন্নতা ও স্যানিটেশন', 'classification' => 'operating', 'color' => 'teal'],
            ['code' => 'INTERNET', 'name' => 'Communication & Internet', 'name_bn' => 'যোগাযোগ ও ইন্টারনেট', 'classification' => 'administrative', 'color' => 'indigo'],
            ['code' => 'INSURANCE', 'name' => 'Insurance', 'name_bn' => 'বীমা', 'classification' => 'administrative', 'color' => 'slate'],
            ['code' => 'PROFESSIONAL', 'name' => 'Professional Services', 'name_bn' => 'পেশাদার সেবা', 'classification' => 'administrative', 'color' => 'violet'],
            ['code' => 'LICENSES', 'name' => 'Business Licenses & Fees', 'name_bn' => 'ব্যবসায়িক লাইসেন্স ও ফি', 'classification' => 'administrative', 'color' => 'amber'],
            ['code' => 'MISC', 'name' => 'Miscellaneous Expenses', 'name_bn' => 'বিবিধ ব্যয়', 'classification' => 'other', 'color' => 'slate'],
        ];

        foreach ($defaults as $idx => $item) {
            ExpenseCategory::create([
                ...$item,
                'business_id' => $businessId,
                'is_system' => true,
                'is_active' => true,
                'sort_order' => $idx + 1,
                'created_by' => $userId,
            ]);
        }
    }

    public function generateRef(int $businessId): string
    {
        $prefix = 'EXP-' . now('Asia/Dhaka')->format('Ymd') . '-';
        $last = Expense::where('business_id', $businessId)
            ->where('expense_ref', 'like', $prefix . '%')
            ->withTrashed()
            ->orderByDesc('id')
            ->value('expense_ref');

        $seq = 1;
        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $seq = ((int) $m[1]) + 1;
        }

        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function createExpense(int $businessId, int $userId, array $data): Expense
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $status = ($data['submit_for_approval'] ?? false) ? 'pending_approval' : 'draft';

            $expense = Expense::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'] ?? null,
                'expense_ref' => $this->generateRef($businessId),
                'title' => $data['title'] ?? null,
                'external_ref' => $data['external_ref'] ?? null,
                'expense_date' => $data['expense_date'] ?? now('Asia/Dhaka')->toDateString(),
                'due_date' => $data['due_date'] ?? null,
                'payee_type' => $data['payee_type'] ?? 'other',
                'payee_name' => $data['payee_name'] ?? null,
                'status' => $status,
                'payment_status' => 'unpaid',
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
            ]);

            $subtotal = '0';
            foreach ($data['lines'] as $line) {
                $qty = number_format((float) ($line['quantity'] ?? 1), 4, '.', '');
                $unitAmt = number_format((float) $line['unit_amount'], 2, '.', '');
                $lineTotal = bcmul($qty, $unitAmt, 2);

                ExpenseLine::create([
                    'expense_id' => $expense->id,
                    'business_id' => $businessId,
                    'category_id' => $line['category_id'] ?? $data['category_id'],
                    'description' => $line['description'],
                    'quantity' => $qty,
                    'unit_amount' => $unitAmt,
                    'line_total' => $lineTotal,
                ]);

                $subtotal = bcadd($subtotal, $lineTotal, 2);
            }

            $discount = number_format((float) ($data['discount_amount'] ?? 0), 2, '.', '');
            $tax = number_format((float) ($data['tax_amount'] ?? 0), 2, '.', '');
            $total = bcadd(bcsub($subtotal, $discount, 2), $tax, 2);

            foreach ($data['allocations'] ?? [] as $alloc) {
                ExpenseAllocation::create([
                    'expense_id' => $expense->id,
                    'business_id' => $businessId,
                    'shop_id' => $alloc['shop_id'] ?? null,
                    'warehouse_id' => $alloc['warehouse_id'] ?? null,
                    'allocation_type' => $alloc['allocation_type'] ?? 'fixed',
                    'percentage' => $alloc['percentage'] ?? null,
                    'amount' => number_format((float) $alloc['amount'], 2, '.', ''),
                ]);
            }

            $expense->update([
                'subtotal' => $subtotal,
                'discount_amount' => $discount,
                'tax_amount' => $tax,
                'total_amount' => $total,
                'outstanding_amount' => $total,
            ]);

            if (!empty($data['post_immediately']) || ($data['action'] ?? null) === 'post') {
                $expense = $this->post($expense, $userId);
                foreach ($data['payments'] ?? [] as $pay) {
                    if ((float) ($pay['amount'] ?? 0) > 0) {
                        $expense = $this->recordPayment($expense, $userId, $pay);
                    }
                }
            }

            return $expense->fresh(['lines.category', 'allocations', 'payments']);
        });
    }

    public function approve(Expense $expense, int $userId): Expense
    {
        return DB::transaction(function () use ($expense, $userId) {
            $locked = Expense::where('id', $expense->id)->lockForUpdate()->firstOrFail();
            if (!in_array($locked->status, ['draft', 'pending_approval'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft or pending expenses can be approved.']);
            }
            $locked->update([
                'status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now(),
            ]);
            return $locked->fresh();
        });
    }

    public function post(Expense $expense, int $userId): Expense
    {
        return DB::transaction(function () use ($expense, $userId) {
            $locked = Expense::where('id', $expense->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === 'posted') {
                return $locked;
            }
            if (in_array($locked->status, ['rejected', 'reversed'], true)) {
                throw ValidationException::withMessages(['status' => 'Rejected or reversed expenses cannot be posted.']);
            }
            $locked->update([
                'status' => 'posted',
                'posted_by' => $userId,
                'posted_at' => now(),
                'approved_by' => $locked->approved_by ?? $userId,
                'approved_at' => $locked->approved_at ?? now(),
            ]);
            return $locked->fresh();
        });
    }

    public function recordPayment(Expense $expense, int $userId, array $data): Expense
    {
        return DB::transaction(function () use ($expense, $userId, $data) {
            $locked = Expense::where('id', $expense->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'posted') {
                throw ValidationException::withMessages(['status' => 'Payments can only be recorded for posted expenses.']);
            }

            $amount = number_format((float) $data['amount'], 2, '.', '');
            if (bccomp($amount, '0', 2) <= 0) {
                throw ValidationException::withMessages(['amount' => 'Payment amount must be greater than zero.']);
            }

            if (bccomp($amount, (string) $locked->outstanding_amount, 2) > 0) {
                throw ValidationException::withMessages(['amount' => 'Payment amount exceeds outstanding expense obligation.']);
            }

            ExpensePayment::create([
                'expense_id' => $locked->id,
                'business_id' => $locked->business_id,
                'payment_ref' => 'EPY-' . now('Asia/Dhaka')->format('YmdHis') . '-' . random_int(100, 999),
                'payment_date' => $data['payment_date'] ?? now('Asia/Dhaka')->toDateString(),
                'payment_method' => $data['payment_method'] ?? 'cash',
                'account_id' => $data['account_id'] ?? null,
                'amount' => $amount,
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
                'recorded_by' => $userId,
            ]);

            if (!empty($data['account_id'])) {
                DB::table('grocery_financial_accounts')
                    ->where('id', (int) $data['account_id'])
                    ->where('business_id', $locked->business_id)
                    ->decrement('current_balance', (float) $amount);
            }

            $newPaid = bcadd((string) $locked->paid_amount, $amount, 2);
            $newOutstanding = bcsub((string) $locked->total_amount, $newPaid, 2);
            $paymentStatus = bccomp($newOutstanding, '0', 2) <= 0 ? 'paid' : 'partially_paid';

            $locked->update([
                'paid_amount' => $newPaid,
                'outstanding_amount' => max(0, (float) $newOutstanding),
                'payment_status' => $paymentStatus,
            ]);

            return $locked->fresh(['payments']);
        });
    }

    public function reverse(Expense $expense, int $userId, string $reason): Expense
    {
        return DB::transaction(function () use ($expense, $userId, $reason) {
            $locked = Expense::where('id', $expense->id)->lockForUpdate()->firstOrFail();
            if ($locked->status !== 'posted') {
                throw ValidationException::withMessages(['status' => 'Only posted expenses can be reversed.']);
            }
            foreach ($locked->payments as $payment) {
                if ($payment->account_id) {
                    DB::table('grocery_financial_accounts')
                        ->where('id', $payment->account_id)
                        ->where('business_id', $locked->business_id)
                        ->increment('current_balance', (float) $payment->amount);
                }
            }
            $locked->update([
                'status' => 'reversed',
                'reversed_by' => $userId,
                'reversed_at' => now(),
                'reversal_reason' => $reason,
            ]);
            return $locked->fresh();
        });
    }
}
