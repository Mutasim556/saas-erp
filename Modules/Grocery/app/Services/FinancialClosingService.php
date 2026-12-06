<?php

namespace Modules\Grocery\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\FinancialPeriod;
use Modules\Grocery\Models\FinancialPeriodSnapshot;

class FinancialClosingService
{
    public function __construct(
        private readonly ProfitLossReportingService $profitLossService,
    ) {}

    public function dashboard(int $businessId): array
    {
        $totalPeriods = FinancialPeriod::where('business_id', $businessId)->count();
        $openPeriods = FinancialPeriod::where('business_id', $businessId)->whereIn('status', ['open', 'reopened'])->count();
        $pendingApproval = FinancialPeriod::where('business_id', $businessId)->where('status', 'pending_approval')->count();
        $closedPeriods = FinancialPeriod::where('business_id', $businessId)->where('status', 'closed')->count();

        $today = now()->timezone('Asia/Dhaka')->toDateString();
        $todayPeriod = FinancialPeriod::where('business_id', $businessId)
            ->where('period_type', 'daily')
            ->whereDate('start_date', $today)
            ->first();

        $monthStart = now()->timezone('Asia/Dhaka')->startOfMonth()->toDateString();
        $monthEnd = now()->timezone('Asia/Dhaka')->endOfMonth()->toDateString();
        $monthPl = $this->profitLossService->dashboard($businessId, [
            'date_from' => $monthStart,
            'date_to' => $monthEnd,
        ]);

        return [
            'kpis' => [
                'today_status' => $todayPeriod?->status ?? 'open',
                'current_month_profit' => $monthPl['kpis']['net_profit'],
                'open_periods' => $openPeriods,
                'pending_approval' => $pendingApproval,
                'reconciliation_issues' => (int) ($monthPl['kpis']['missing_cost_lines'] ?? 0),
                'closed_periods' => $closedPeriods,
                'total_periods' => $totalPeriods,
            ],
            'current_month' => $monthPl['kpis'],
        ];
    }

    public function periods(int $businessId, int $perPage = 10): LengthAwarePaginator
    {
        return FinancialPeriod::query()
            ->where('business_id', $businessId)
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function createPeriod(int $businessId, int $userId, array $data): FinancialPeriod
    {
        $overlap = FinancialPeriod::query()
            ->where('business_id', $businessId)
            ->where('period_type', $data['period_type'])
            ->where(function ($q) use ($data) {
                $q->whereBetween('start_date', [$data['start_date'], $data['end_date']])
                    ->orWhereBetween('end_date', [$data['start_date'], $data['end_date']]);
            })
            ->exists();

        if ($overlap) {
            throw ValidationException::withMessages([
                'start_date' => 'The selected date range overlaps an existing financial period.',
            ]);
        }

        return FinancialPeriod::create([
            'business_id' => $businessId,
            'shop_id' => $data['shop_id'] ?? null,
            'period_ref' => 'FP-'.strtoupper(substr(md5($businessId.$data['start_date'].microtime()), 0, 8)),
            'name' => $data['name'],
            'financial_year' => $data['financial_year'] ?? now()->timezone('Asia/Dhaka')->format('Y'),
            'period_type' => $data['period_type'],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'status' => 'open',
            'closing_version' => 0,
            'created_by' => $userId,
        ]);
    }

    public function closePeriod(int $businessId, int $periodId, int $userId): FinancialPeriod
    {
        return DB::transaction(function () use ($businessId, $periodId, $userId) {
            $period = FinancialPeriod::query()
                ->where('business_id', $businessId)
                ->whereKey($periodId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($period->status === 'closed') {
                throw ValidationException::withMessages([
                    'status' => 'This financial period is already closed.',
                ]);
            }

            $pl = $this->profitLossService->dashboard($businessId, [
                'date_from' => $period->start_date->format('Y-m-d'),
                'date_to' => $period->end_date->format('Y-m-d'),
                'shop_id' => $period->shop_id,
            ]);

            $k = $pl['kpis'];
            $nextVersion = (int) $period->closing_version + 1;

            $period->update([
                'status' => 'closed',
                'closing_version' => $nextVersion,
                'net_sales_revenue' => $k['net_sales_revenue'],
                'net_cogs' => $k['net_cogs'],
                'gross_profit' => $k['gross_profit'],
                'operating_expenses' => $k['operating_expenses'],
                'net_profit' => $k['net_profit'],
                'approved_by' => $userId,
                'approved_at' => now(),
                'closed_by' => $userId,
                'closed_at' => now(),
            ]);

            FinancialPeriodSnapshot::create([
                'business_id' => $businessId,
                'financial_period_id' => $period->id,
                'version' => $nextVersion,
                'snapshot_json' => $pl,
                'closed_by' => $userId,
                'closed_at' => now(),
            ]);

            return $period->fresh();
        });
    }

    public function reopenPeriod(int $businessId, int $periodId, string $reason): FinancialPeriod
    {
        return DB::transaction(function () use ($businessId, $periodId, $reason) {
            $period = FinancialPeriod::query()
                ->where('business_id', $businessId)
                ->whereKey($periodId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($period->status !== 'closed') {
                throw ValidationException::withMessages([
                    'status' => 'Only closed financial periods can be reopened.',
                ]);
            }

            $period->update([
                'status' => 'reopened',
                'reopen_reason' => $reason,
            ]);

            return $period->fresh();
        });
    }

    public function isDateLocked(int $businessId, string $date): bool
    {
        return FinancialPeriod::query()
            ->where('business_id', $businessId)
            ->where('status', 'closed')
            ->whereDate('start_date', '<=', $date)
            ->whereDate('end_date', '>=', $date)
            ->exists();
    }
}
