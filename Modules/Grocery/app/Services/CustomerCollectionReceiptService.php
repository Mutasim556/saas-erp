<?php

namespace Modules\Grocery\Services;

use Modules\Business\Models\Business;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerCollection;

class CustomerCollectionReceiptService
{
    private const SCALE = 6;

    public function buildReceiptData(CustomerCollection $collection): array
    {
        $collection->loadMissing([
            'customer.customerGroup:id,name',
            'shop:id,name',
            'tenders.paymentMethod:id,name,code',
            'tenders.financialAccount:id,name,account_type',
            'allocations.obligation:id,reference_number,original_amount,remaining_amount,due_date',
            'creator:id,name',
            'poster:id,name',
        ]);

        $business = Business::query()->find($collection->business_id);
        $projection = CustomerAccountProjection::query()
            ->where('business_id', $collection->business_id)
            ->where('customer_id', $collection->customer_id)
            ->first();

        $previousGross = $collection->previous_gross_receivables;
        $remainingGross = $collection->remaining_gross_receivables;

        // Safe historical reconstruction for pre-snapshot posted collections
        if ($previousGross === null && $collection->status === 'posted') {
            $entry = CustomerAccountEntry::query()
                ->where('business_id', $collection->business_id)
                ->where('customer_id', $collection->customer_id)
                ->where('reference_type', CustomerCollection::class)
                ->where('reference_id', $collection->id)
                ->first();

            if ($entry) {
                $priorNet = (string) (CustomerAccountEntry::query()
                    ->where('business_id', $collection->business_id)
                    ->where('customer_id', $collection->customer_id)
                    ->where('id', '<', $entry->id)
                    ->sum('signed_delta') ?: '0.000000');
                $previousGross = bccomp($priorNet, '0', self::SCALE) > 0 ? $priorNet : '0.000000';
                $remainingGross = bcsub($previousGross, (string) $collection->allocated_due_amount, self::SCALE);
                if (bccomp($remainingGross, '0', self::SCALE) < 0) {
                    $remainingGross = '0.000000';
                }
            }
        }

        $totalTender = (string) $collection->total_tender_amount;
        $appliedAdvance = (string) $collection->applied_advance_amount;
        $allocatedDue = (string) $collection->allocated_due_amount;
        $newAdvance = (string) $collection->excess_to_advance_amount;

        return [
            'id' => $collection->id,
            'reference_number' => $collection->reference_number,
            'collection_type' => $collection->collection_type,
            'collection_date' => $collection->collection_date?->toDateString() ?? (string) $collection->collection_date,
            'status' => $collection->status,
            'is_draft' => $collection->status === 'draft',
            'is_cancelled' => $collection->status === 'cancelled',
            'is_reversed' => $collection->status === 'reversed',
            'reversal_reason' => $collection->reversal_reason,
            'reversed_at' => $collection->reversed_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'posted_at' => $collection->posted_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'collected_by' => $collection->poster?->name ?? $collection->creator?->name ?? 'System',
            'notes' => $collection->notes,
            'is_advance_application_only' => $collection->collection_type === 'advance_application' && bccomp($totalTender, '0', self::SCALE) === 0,
            'business' => [
                'name' => $business?->name ?? 'Business',
                'address' => $business?->address ?? '',
                'phone' => $business?->phone ?? '',
                'email' => $business?->email ?? '',
                'logo_url' => $business?->logo_path ? asset('storage/'.$business->logo_path) : null,
                'shop_name' => $collection->shop?->name ?? '',
            ],
            'customer' => [
                'id' => $collection->customer?->id,
                'customer_code' => $collection->customer?->customer_code,
                'name' => $collection->customer?->name,
                'name_bn' => $collection->customer?->name_bn,
                'phone' => $collection->customer?->phone,
                'group_name' => $collection->customer?->customerGroup?->name,
            ],
            'tenders' => $collection->tenders->map(fn ($t) => [
                'id' => $t->id,
                'payment_method' => $t->paymentMethod?->name ?? 'Cash',
                'financial_account' => $t->financialAccount?->name ?? '',
                'amount' => (string) $t->amount,
                'reference' => $t->reference,
            ])->values()->all(),
            'allocations' => $collection->allocations->map(fn ($a) => [
                'id' => $a->id,
                'obligation_id' => $a->obligation_id,
                'reference_number' => $a->obligation?->reference_number ?? ('OBL-'.$a->obligation_id),
                'due_date' => $a->obligation?->due_date?->toDateString(),
                'original_amount' => (string) ($a->obligation?->original_amount ?? '0'),
                'previous_outstanding' => $a->previous_remaining_amount,
                'allocated_amount' => (string) $a->allocated_amount,
                'remaining_outstanding' => $a->after_remaining_amount,
            ])->values()->all(),
            'summary' => [
                'previous_gross_receivables' => $previousGross,
                'total_tender_amount' => $totalTender,
                'applied_advance_amount' => $appliedAdvance,
                'allocated_due_amount' => $allocatedDue,
                'excess_to_advance_amount' => $newAdvance,
                'remaining_gross_receivables' => $remainingGross,
                'previous_available_advances' => $collection->previous_available_advances,
                'remaining_available_advances' => $collection->remaining_available_advances,
                'current_gross_receivables' => (string) ($projection?->gross_receivables ?? '0.000000'),
                'amount_in_words' => $this->amountInWords((float) $totalTender),
            ],
        ];
    }

    public function amountInWords(float $amount): string
    {
        $whole = (int) floor($amount);
        $paisa = (int) round(($amount - $whole) * 100);
        $words = $this->integerToWords($whole).' Taka';
        if ($paisa > 0) {
            $words .= ' and '.$this->integerToWords($paisa).' Paisa';
        }

        return $words.' Only';
    }

    private function integerToWords(int $num): string
    {
        if ($num === 0) {
            return 'Zero';
        }
        $ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        $parts = [];
        if ($num >= 10000000) {
            $parts[] = $this->integerToWords(intdiv($num, 10000000)).' Crore';
            $num %= 10000000;
        }
        if ($num >= 100000) {
            $parts[] = $this->integerToWords(intdiv($num, 100000)).' Lakh';
            $num %= 100000;
        }
        if ($num >= 1000) {
            $parts[] = $this->integerToWords(intdiv($num, 1000)).' Thousand';
            $num %= 1000;
        }
        if ($num >= 100) {
            $parts[] = $ones[intdiv($num, 100)].' Hundred';
            $num %= 100;
        }
        if ($num >= 20) {
            $parts[] = $tens[intdiv($num, 10)].($num % 10 > 0 ? ' '.$ones[$num % 10] : '');
        } elseif ($num > 0) {
            $parts[] = $ones[$num];
        }

        return implode(' ', $parts);
    }
}
