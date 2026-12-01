<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;

class CustomerLedgerQueryService
{
    public const SCALE = 6;

    /**
     * @return array<string, mixed>
     */
    public function getLedger(
        int $businessId,
        Customer $customer,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $entryType = null,
        ?string $search = null,
        int $perPage = 20,
        int $page = 1,
    ): array {
        $projection = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $isInitialized = (bool) ($projection?->is_initialized ?? false);

        // Brought forward: all entries strictly before startDate
        $openingBalance = '0.000000';
        if ($startDate !== null && $startDate !== '') {
            $priorEntries = CustomerAccountEntry::query()
                ->where('business_id', $businessId)
                ->where('customer_id', $customer->id)
                ->whereDate('effective_date', '<', $startDate)
                ->orderBy('effective_date')
                ->orderBy('id')
                ->get(['signed_delta']);

            foreach ($priorEntries as $pe) {
                $openingBalance = bcadd($openingBalance, (string) $pe->signed_delta, self::SCALE);
            }
        }

        // Full period entries in deterministic order to compute true running balances
        $periodEntries = CustomerAccountEntry::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->when($startDate, fn ($q) => $q->whereDate('effective_date', '>=', $startDate))
            ->when($endDate, fn ($q) => $q->whereDate('effective_date', '<=', $endDate))
            ->with('actor:id,name')
            ->orderBy('effective_date')
            ->orderBy('id')
            ->get();

        $running = $openingBalance;
        $periodDebits = '0.000000';
        $periodCredits = '0.000000';
        $enriched = [];

        foreach ($periodEntries as $entry) {
            $periodDebits = bcadd($periodDebits, (string) $entry->debit_amount, self::SCALE);
            $periodCredits = bcadd($periodCredits, (string) $entry->credit_amount, self::SCALE);
            $running = bcadd($running, (string) $entry->signed_delta, self::SCALE);

            $enriched[] = [
                'id' => $entry->id,
                'effective_date' => $entry->effective_date?->format('Y-m-d'),
                'reference_number' => $entry->reference_number,
                'entry_type' => $entry->entry_type,
                'debit_amount' => $entry->debit_amount,
                'credit_amount' => $entry->credit_amount,
                'signed_delta' => $entry->signed_delta,
                'running_balance' => $running,
                'notes' => $entry->notes,
                'actor_name' => $entry->actor?->name,
                'created_at' => $entry->created_at?->toISOString(),
            ];
        }

        $closingBalance = $running;

        // Apply display filters without altering true running balances
        $filtered = array_values(array_filter($enriched, function (array $row) use ($entryType, $search) {
            if ($entryType && $entryType !== 'all' && $row['entry_type'] !== $entryType) {
                return false;
            }
            if ($search) {
                $needle = strtolower($search);
                if (! str_contains(strtolower((string) $row['reference_number']), $needle)
                    && ! str_contains(strtolower((string) $row['notes']), $needle)) {
                    return false;
                }
            }

            return true;
        }));

        $total = count($filtered);
        $offset = max(0, ($page - 1) * $perPage);
        $slice = array_slice($filtered, $offset, $perPage);
        $paginator = new LengthAwarePaginator($slice, $total, $perPage, $page, [
            'path' => request()->url(),
            'query' => request()->query(),
        ]);

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->orderBy('due_date')
            ->orderBy('id')
            ->get();

        $advances = CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['available', 'partially_used'])
            ->orderBy('id')
            ->get();

        $grossReceivables = '0.000000';
        foreach ($obligations as $ob) {
            $grossReceivables = bcadd($grossReceivables, (string) $ob->remaining_amount, self::SCALE);
        }

        $availableAdvances = '0.000000';
        foreach ($advances as $adv) {
            $availableAdvances = bcadd($availableAdvances, (string) $adv->remaining_amount, self::SCALE);
        }

        $aging = $this->calculateDueAging($obligations, $endDate ? Carbon::parse($endDate, 'Asia/Dhaka') : now('Asia/Dhaka'));

        return [
            'is_initialized' => $isInitialized,
            'initialization_type' => $projection?->initialization_type,
            'summary' => [
                'opening_balance' => $openingBalance,
                'period_debits' => $periodDebits,
                'period_credits' => $periodCredits,
                'closing_balance' => $closingBalance,
                'gross_receivables' => $grossReceivables,
                'available_advances' => $availableAdvances,
                'overdue_amount' => $aging['overdue_total'],
            ],
            'entries' => $paginator,
            'all_filtered_entries' => $filtered,
            'obligations' => $obligations,
            'advances' => $advances,
            'aging' => $aging,
        ];
    }

    /**
     * @param  \Illuminate\Support\Collection<int, CustomerReceivableObligation>  $obligations
     * @return array<string, mixed>
     */
    public function calculateDueAging($obligations, Carbon $asOf): array
    {
        $asOfDate = $asOf->copy()->timezone('Asia/Dhaka')->startOfDay();
        $buckets = [
            'not_due' => '0.000000',
            'due_today' => '0.000000',
            'overdue_1_7' => '0.000000',
            'overdue_8_30' => '0.000000',
            'overdue_31_60' => '0.000000',
            'overdue_61_90' => '0.000000',
            'overdue_91_plus' => '0.000000',
            'unknown_due_date' => '0.000000',
        ];
        $overdueTotal = '0.000000';

        foreach ($obligations as $ob) {
            $amt = (string) $ob->remaining_amount;
            if ($ob->due_date === null) {
                $buckets['unknown_due_date'] = bcadd($buckets['unknown_due_date'], $amt, self::SCALE);
                continue;
            }

            $due = $ob->due_date->copy()->startOfDay();
            $diffDays = (int) $due->diffInDays($asOfDate, false);

            if ($diffDays < 0) {
                $buckets['not_due'] = bcadd($buckets['not_due'], $amt, self::SCALE);
            } elseif ($diffDays === 0) {
                $buckets['due_today'] = bcadd($buckets['due_today'], $amt, self::SCALE);
            } else {
                $overdueTotal = bcadd($overdueTotal, $amt, self::SCALE);
                if ($diffDays <= 7) {
                    $buckets['overdue_1_7'] = bcadd($buckets['overdue_1_7'], $amt, self::SCALE);
                } elseif ($diffDays <= 30) {
                    $buckets['overdue_8_30'] = bcadd($buckets['overdue_8_30'], $amt, self::SCALE);
                } elseif ($diffDays <= 60) {
                    $buckets['overdue_31_60'] = bcadd($buckets['overdue_31_60'], $amt, self::SCALE);
                } elseif ($diffDays <= 90) {
                    $buckets['overdue_61_90'] = bcadd($buckets['overdue_61_90'], $amt, self::SCALE);
                } else {
                    $buckets['overdue_91_plus'] = bcadd($buckets['overdue_91_plus'], $amt, self::SCALE);
                }
            }
        }

        return [
            'as_of_date' => $asOfDate->toDateString(),
            'buckets' => $buckets,
            'overdue_total' => $overdueTotal,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getAllCustomersSummary(
        int $businessId,
        ?string $search = null,
        ?string $initStatus = null,
        ?int $customerGroupId = null,
        int $perPage = 10,
        int $page = 1,
        string $sortBy = 'name',
        string $sortDir = 'asc',
    ): array {
        $customers = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', false)
            ->with(['customerGroup:id,name'])
            ->orderBy('name')
            ->get(['id', 'customer_code', 'name', 'name_bn', 'customer_group_id', 'status']);

        $projections = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->get()
            ->keyBy('customer_id');

        $overdueByCustomer = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('remaining_amount', '>', 0)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<', now()->toDateString())
            ->selectRaw('customer_id, SUM(remaining_amount) as overdue_total')
            ->groupBy('customer_id')
            ->pluck('overdue_total', 'customer_id');

        $rows = [];
        $totals = [
            'total_customers' => $customers->count(),
            'customers_with_dues' => 0,
            'gross_receivables' => '0.000000',
            'available_advances' => '0.000000',
            'overdue_receivables' => '0.000000',
            'net_position' => '0.000000',
            'uninitialized_accounts' => 0,
        ];

        foreach ($customers as $c) {
            $proj = $projections->get($c->id);
            $isInit = (bool) ($proj?->is_initialized ?? false);
            $gross = $proj?->gross_receivables ?? '0.000000';
            $adv = $proj?->available_advances ?? '0.000000';
            $net = $proj?->net_position ?? '0.000000';
            $overdue = (string) ($overdueByCustomer->get($c->id) ?? '0.000000');

            if (! $isInit) {
                $totals['uninitialized_accounts']++;
            }
            if (bccomp($gross, '0', self::SCALE) > 0) {
                $totals['customers_with_dues']++;
            }
            $totals['gross_receivables'] = bcadd($totals['gross_receivables'], $gross, self::SCALE);
            $totals['available_advances'] = bcadd($totals['available_advances'], $adv, self::SCALE);
            $totals['overdue_receivables'] = bcadd($totals['overdue_receivables'], $overdue, self::SCALE);
            $totals['net_position'] = bcadd($totals['net_position'], $net, self::SCALE);

            if ($search) {
                $needle = strtolower($search);
                if (
                    ! str_contains(strtolower($c->name), $needle)
                    && ! str_contains(strtolower((string) $c->name_bn), $needle)
                    && ! str_contains(strtolower($c->customer_code), $needle)
                ) {
                    continue;
                }
            }

            if ($initStatus === 'initialized' && ! $isInit) {
                continue;
            }
            if ($initStatus === 'uninitialized' && $isInit) {
                continue;
            }
            if ($customerGroupId && (int) $c->customer_group_id !== $customerGroupId) {
                continue;
            }

            $rows[] = [
                'id' => $c->id,
                'customer_code' => $c->customer_code,
                'name' => $c->name,
                'name_bn' => $c->name_bn,
                'customer_group_id' => $c->customer_group_id,
                'group_name' => $c->customerGroup?->name,
                'status' => $c->status,
                'is_initialized' => $isInit,
                'gross_receivables' => $gross,
                'available_advances' => $adv,
                'overdue_amount' => $overdue,
                'net_position' => $net,
            ];
        }

        $dir = strtolower($sortDir) === 'desc' ? -1 : 1;
        usort($rows, function (array $a, array $b) use ($sortBy, $dir): int {
            $cmp = match ($sortBy) {
                'gross_receivables', 'available_advances', 'overdue_amount', 'net_position' => bccomp((string) $a[$sortBy], (string) $b[$sortBy], self::SCALE),
                default => strcasecmp((string) $a['name'], (string) $b['name']),
            };

            return $cmp !== 0 ? $cmp * $dir : ($a['id'] <=> $b['id']);
        });

        $total = count($rows);
        $perPage = in_array($perPage, [10, 25, 50, 100], true) ? $perPage : 10;
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min(max(1, $page), $lastPage);
        $offset = ($page - 1) * $perPage;
        $sliced = array_slice($rows, $offset, $perPage);

        $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
            $sliced,
            $total,
            $perPage,
            $page,
            ['path' => request()->url(), 'query' => request()->query()]
        );

        return [
            'totals' => $totals,
            'customers' => $paginator,
        ];
    }

    /**
     * @return \Illuminate\Contracts\Pagination\LengthAwarePaginator
     */
    public function getAllTransactions(
        int $businessId,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $entryType = null,
        ?string $search = null,
        int $perPage = 25,
    ) {
        return CustomerAccountEntry::query()
            ->where('business_id', $businessId)
            ->with(['customer:id,customer_code,name', 'actor:id,name'])
            ->when($startDate, fn ($q) => $q->whereDate('effective_date', '>=', $startDate))
            ->when($endDate, fn ($q) => $q->whereDate('effective_date', '<=', $endDate))
            ->when($entryType && $entryType !== 'all', fn ($q) => $q->where('entry_type', $entryType))
            ->when($search, fn ($q) => $q->where(function ($sq) use ($search) {
                $sq->where('reference_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($cq) => $cq->where('name', 'like', "%{$search}%")->orWhere('customer_code', 'like', "%{$search}%"));
            }))
            ->orderByDesc('effective_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
