<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Models\CustomerReceivableObligation;

class CustomerAccountService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerService $customerService,
    ) {}

    public function previewNextReference(int $businessId): string
    {
        $last = CustomerOpeningBalance::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('reference_number');

        return $this->formatNextReference($last);
    }

    private function generateReferenceLocked(int $businessId): string
    {
        $last = CustomerOpeningBalance::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('reference_number');

        return $this->formatNextReference($last);
    }

    private function formatNextReference(?string $last): string
    {
        $next = 1;
        if (is_string($last) && preg_match('/COB-(\d+)/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return 'COB-'.str_pad((string) $next, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $actorId, array $data): CustomerOpeningBalance
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $customer = Customer::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $data['customer_id']);

            if ($customer->is_walk_in) {
                throw ValidationException::withMessages([
                    'customer_id' => 'Opening balances cannot be created for a generic walk-in customer.',
                ]);
            }

            $type = (string) $data['opening_type'];
            $amount = $type === 'confirmed_zero'
                ? '0.000000'
                : number_format((float) ($data['amount'] ?? 0), self::SCALE, '.', '');

            if ($type !== 'confirmed_zero' && bccomp($amount, '0', self::SCALE) <= 0) {
                throw ValidationException::withMessages([
                    'amount' => 'Amount must be greater than zero for receivable or advance opening balances.',
                ]);
            }

            return CustomerOpeningBalance::create([
                'business_id' => $businessId,
                'customer_id' => $customer->id,
                'shop_id' => ! empty($data['shop_id']) ? (int) $data['shop_id'] : null,
                'reference_number' => $this->generateReferenceLocked($businessId),
                'opening_type' => $type,
                'amount' => $amount,
                'opening_date' => $data['opening_date'],
                'due_date' => $type === 'receivable' ? ($data['due_date'] ?? null) : null,
                'source_reference' => $data['source_reference'] ?? null,
                'migration_dataset_ref' => $data['migration_dataset_ref'] ?? null,
                'notes' => $data['notes'] ?? null,
                'status' => 'draft',
                'created_by' => $actorId,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(CustomerOpeningBalance $openingBalance, array $data): CustomerOpeningBalance
    {
        if ($openingBalance->status !== 'draft') {
            throw ValidationException::withMessages([
                'status' => 'Only draft opening balances can be edited.',
            ]);
        }

        $pick = static fn (string $key, mixed $current): mixed => array_key_exists($key, $data) ? $data[$key] : $current;
        $type = (string) $pick('opening_type', $openingBalance->opening_type);
        $amount = $type === 'confirmed_zero'
            ? '0.000000'
            : number_format((float) $pick('amount', $openingBalance->amount), self::SCALE, '.', '');

        if ($type !== 'confirmed_zero' && bccomp($amount, '0', self::SCALE) <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'Amount must be greater than zero for receivable or advance opening balances.',
            ]);
        }

        $openingBalance->update([
            'shop_id' => $pick('shop_id', $openingBalance->shop_id),
            'opening_type' => $type,
            'amount' => $amount,
            'opening_date' => $pick('opening_date', $openingBalance->opening_date?->format('Y-m-d')),
            'due_date' => $type === 'receivable' ? $pick('due_date', $openingBalance->due_date?->format('Y-m-d')) : null,
            'source_reference' => $pick('source_reference', $openingBalance->source_reference),
            'notes' => $pick('notes', $openingBalance->notes),
            'version' => $openingBalance->version + 1,
        ]);

        return $openingBalance->fresh();
    }

    public function cancelDraft(CustomerOpeningBalance $openingBalance): CustomerOpeningBalance
    {
        if ($openingBalance->status !== 'draft') {
            throw ValidationException::withMessages([
                'status' => 'Only draft opening balances can be cancelled.',
            ]);
        }

        $openingBalance->update(['status' => 'cancelled']);

        return $openingBalance->fresh();
    }

    public function postOpeningBalance(
        CustomerOpeningBalance $openingBalance,
        int $actorId,
        ?string $idempotencyKey = null,
    ): CustomerOpeningBalance {
        $idempotencyKey ??= 'cob-post-'.$openingBalance->id;

        return DB::transaction(function () use ($openingBalance, $actorId, $idempotencyKey) {
            $locked = CustomerOpeningBalance::query()
                ->where('business_id', $openingBalance->business_id)
                ->whereKey($openingBalance->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'posted' && $locked->idempotency_key === $idempotencyKey) {
                return $locked;
            }

            if ($locked->status !== 'draft') {
                throw ValidationException::withMessages([
                    'status' => 'Only draft opening balances can be posted.',
                ]);
            }

            $customer = Customer::query()
                ->where('business_id', $locked->business_id)
                ->whereKey($locked->customer_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($customer->is_walk_in) {
                throw ValidationException::withMessages([
                    'customer_id' => 'Walk-in customers cannot have posted opening balances.',
                ]);
            }

            $projection = CustomerAccountProjection::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->first();

            if ($projection && $projection->is_initialized) {
                throw ValidationException::withMessages([
                    'customer_id' => 'Customer financial account is already initialized.',
                ]);
            }

            $entryId = null;
            $grossReceivables = '0.000000';
            $availableAdvances = '0.000000';
            $netPosition = '0.000000';

            if ($locked->opening_type === 'receivable') {
                $entry = CustomerAccountEntry::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $customer->id,
                    'entry_type' => 'opening_receivable',
                    'reference_type' => CustomerOpeningBalance::class,
                    'reference_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'debit_amount' => $locked->amount,
                    'credit_amount' => '0.000000',
                    'signed_delta' => $locked->amount,
                    'effective_date' => $locked->opening_date,
                    'actor_id' => $actorId,
                    'notes' => $locked->notes ?? 'Opening receivable',
                    'idempotency_key' => 'entry-'.$idempotencyKey,
                    'created_at' => now(),
                ]);
                $entryId = $entry->id;

                CustomerReceivableObligation::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $customer->id,
                    'source_type' => CustomerOpeningBalance::class,
                    'source_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'original_amount' => $locked->amount,
                    'remaining_amount' => $locked->amount,
                    'due_date' => $locked->due_date,
                    'status' => 'open',
                ]);

                $grossReceivables = $locked->amount;
                $netPosition = $locked->amount;
            } elseif ($locked->opening_type === 'advance') {
                $signedDelta = bcsub('0.000000', $locked->amount, self::SCALE);
                $entry = CustomerAccountEntry::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $customer->id,
                    'entry_type' => 'opening_advance',
                    'reference_type' => CustomerOpeningBalance::class,
                    'reference_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'debit_amount' => '0.000000',
                    'credit_amount' => $locked->amount,
                    'signed_delta' => $signedDelta,
                    'effective_date' => $locked->opening_date,
                    'actor_id' => $actorId,
                    'notes' => $locked->notes ?? 'Opening advance',
                    'idempotency_key' => 'entry-'.$idempotencyKey,
                    'created_at' => now(),
                ]);
                $entryId = $entry->id;

                CustomerAdvanceCredit::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $customer->id,
                    'source_type' => CustomerOpeningBalance::class,
                    'source_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'original_amount' => $locked->amount,
                    'remaining_amount' => $locked->amount,
                    'status' => 'available',
                ]);

                $availableAdvances = $locked->amount;
                $netPosition = $signedDelta;
            }

            CustomerAccountProjection::updateOrCreate(
                ['business_id' => $locked->business_id, 'customer_id' => $customer->id],
                [
                    'is_initialized' => true,
                    'initialization_type' => $locked->opening_type,
                    'initialized_at' => now(),
                    'gross_receivables' => $grossReceivables,
                    'available_advances' => $availableAdvances,
                    'net_position' => $netPosition,
                    'last_entry_id' => $entryId,
                ],
            );

            $locked->update([
                'status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'posted_by' => $actorId,
                'posted_at' => now(),
            ]);

            $this->customerService->recordAudit($customer, $actorId, 'opening_balance_posted', [
                'reference_number' => $locked->reference_number,
                'opening_type' => $locked->opening_type,
                'amount' => $locked->amount,
            ]);

            return $locked->fresh();
        });
    }

    public function reverseOpeningBalance(
        CustomerOpeningBalance $openingBalance,
        int $actorId,
        string $reason,
    ): CustomerOpeningBalance {
        return DB::transaction(function () use ($openingBalance, $actorId, $reason) {
            $locked = CustomerOpeningBalance::query()
                ->where('business_id', $openingBalance->business_id)
                ->whereKey($openingBalance->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== 'posted') {
                throw ValidationException::withMessages([
                    'status' => 'Only posted opening balances can be reversed.',
                ]);
            }

            if ($locked->opening_type === 'receivable') {
                $obligation = CustomerReceivableObligation::query()
                    ->where('source_type', CustomerOpeningBalance::class)
                    ->where('source_id', $locked->id)
                    ->lockForUpdate()
                    ->first();

                if ($obligation && bccomp($obligation->remaining_amount, $obligation->original_amount, self::SCALE) !== 0) {
                    throw ValidationException::withMessages([
                        'status' => 'Cannot reverse an opening receivable that has already been partially or fully settled.',
                    ]);
                }

                if ($obligation) {
                    $obligation->update(['remaining_amount' => '0.000000', 'status' => 'reversed']);
                }

                CustomerAccountEntry::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $locked->customer_id,
                    'entry_type' => 'opening_reversal',
                    'reference_type' => CustomerOpeningBalance::class,
                    'reference_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'debit_amount' => '0.000000',
                    'credit_amount' => $locked->amount,
                    'signed_delta' => bcsub('0.000000', $locked->amount, self::SCALE),
                    'effective_date' => now()->toDateString(),
                    'actor_id' => $actorId,
                    'notes' => "Reversal: {$reason}",
                    'idempotency_key' => 'rev-'.$locked->id.'-'.Str::uuid(),
                    'created_at' => now(),
                ]);
            } elseif ($locked->opening_type === 'advance') {
                $advance = CustomerAdvanceCredit::query()
                    ->where('source_type', CustomerOpeningBalance::class)
                    ->where('source_id', $locked->id)
                    ->lockForUpdate()
                    ->first();

                if ($advance && bccomp($advance->remaining_amount, $advance->original_amount, self::SCALE) !== 0) {
                    throw ValidationException::withMessages([
                        'status' => 'Cannot reverse an opening advance that has already been consumed.',
                    ]);
                }

                if ($advance) {
                    $advance->update(['remaining_amount' => '0.000000', 'status' => 'reversed']);
                }

                CustomerAccountEntry::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $locked->customer_id,
                    'entry_type' => 'opening_reversal',
                    'reference_type' => CustomerOpeningBalance::class,
                    'reference_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'debit_amount' => $locked->amount,
                    'credit_amount' => '0.000000',
                    'signed_delta' => $locked->amount,
                    'effective_date' => now()->toDateString(),
                    'actor_id' => $actorId,
                    'notes' => "Reversal: {$reason}",
                    'idempotency_key' => 'rev-'.$locked->id.'-'.Str::uuid(),
                    'created_at' => now(),
                ]);
            }

            CustomerAccountProjection::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $locked->customer_id)
                ->update([
                    'is_initialized' => false,
                    'initialization_type' => null,
                    'initialized_at' => null,
                    'gross_receivables' => '0.000000',
                    'available_advances' => '0.000000',
                    'net_position' => '0.000000',
                ]);

            $locked->update([
                'status' => 'reversed',
                'reversed_by' => $actorId,
                'reversed_at' => now(),
                'reversal_reason' => $reason,
            ]);

            return $locked->fresh();
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function getAccountSummary(int $businessId, int $customerId): array
    {
        $projection = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customerId)
            ->first();

        $latestOpening = CustomerOpeningBalance::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customerId)
            ->latest('id')
            ->first(['id', 'reference_number', 'opening_type', 'amount', 'status', 'opening_date']);

        return [
            'is_initialized' => (bool) ($projection?->is_initialized ?? false),
            'initialization_type' => $projection?->initialization_type,
            'initialized_at' => $projection?->initialized_at?->toISOString(),
            'gross_receivables' => $projection?->gross_receivables ?? '0.000000',
            'available_advances' => $projection?->available_advances ?? '0.000000',
            'net_position' => $projection?->net_position ?? '0.000000',
            'latest_opening' => $latestOpening,
        ];
    }
}
