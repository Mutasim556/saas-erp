<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class EmployeeActivityService
{
    public function activityDashboard(int $businessId, array $filters = []): array
    {
        $employeesWithActivity = Schema::hasTable('grocery_audit_logs')
            ? DB::table('grocery_audit_logs')->where('business_id', $businessId)->distinct('actor_id')->count('actor_id')
            : 0;
        $recordedEvents = Schema::hasTable('grocery_audit_logs')
            ? DB::table('grocery_audit_logs')->where('business_id', $businessId)->count()
            : 0;
        $postedSales = Schema::hasTable('grocery_sale_invoices')
            ? DB::table('grocery_sale_invoices')->where('business_id', $businessId)->count()
            : 0;
        $postedPurchases = Schema::hasTable('grocery_purchase_invoices')
            ? DB::table('grocery_purchase_invoices')->where('business_id', $businessId)->count()
            : 0;
        $inventoryOps = Schema::hasTable('grocery_stock_movements')
            ? DB::table('grocery_stock_movements')->where('business_id', $businessId)->count()
            : 0;
        $financialOps = Schema::hasTable('grocery_expenses')
            ? DB::table('grocery_expenses')->where('business_id', $businessId)->count()
            : 0;

        $recent = $this->auditLogs($businessId, ['per_page' => 10])['rows'];

        return [
            'kpis' => [
                'employees_with_activity' => $employeesWithActivity,
                'recorded_events' => $recordedEvents,
                'posted_sales' => $postedSales,
                'posted_purchases' => $postedPurchases,
                'inventory_ops' => $inventoryOps,
                'financial_ops' => $financialOps,
            ],
            'recent_events' => $recent,
        ];
    }

    public function auditLogs(int $businessId, array $filters = []): array
    {
        if (!Schema::hasTable('grocery_audit_logs')) {
            return ['rows' => [], 'pagination' => ['total' => 0, 'per_page' => 10, 'current_page' => 1, 'last_page' => 1]];
        }

        $q = DB::table('grocery_audit_logs')->where('business_id', $businessId);

        if (!empty($filters['search'])) {
            $term = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($term) {
                $w->where('actor_name', 'like', $term)
                    ->orWhere('module', 'like', $term)
                    ->orWhere('action', 'like', $term)
                    ->orWhere('document_ref', 'like', $term);
            });
        }
        if (!empty($filters['module'])) {
            $q->where('module', $filters['module']);
        }
        if (!empty($filters['result'])) {
            $q->where('result', $filters['result']);
        }

        $total = (clone $q)->count();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $rows = $q->orderByDesc('id')
            ->offset(($page - 1) * $perPage)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'event_ref' => 'EVT-' . str_pad((string) $r->id, 6, '0', STR_PAD_LEFT),
                'created_at' => $r->created_at,
                'actor_name' => $r->actor_name ?? 'System',
                'module' => $r->module,
                'action' => $r->action,
                'document_ref' => $r->document_ref ?? '-',
                'result' => $r->result,
            ])
            ->all();

        return [
            'rows' => $rows,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }
}
