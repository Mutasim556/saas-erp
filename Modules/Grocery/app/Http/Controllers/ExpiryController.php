<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\ExpiryStatus;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\ExpiryNotification;
use Modules\Grocery\Models\ExpirySetting;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\ExpiryTrackingService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExpiryController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ExpiryTrackingService $expiryService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $expiryStatus = (string) $request->query('expiry_status', 'all');
        $today = $this->expiryService->getBusinessToday($businessId);

        $query = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->where('quantity_on_hand', '>', 0)
            ->with([
                'batch.variant.product:id,name,name_bn,code,category_id',
                'batch.variant.baseUnit:id,short_name',
                'warehouse:id,name,code',
            ]);

        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        if ($search !== '') {
            $query->whereHas('batch', function ($q) use ($search) {
                $q->where('batch_code', 'like', "%{$search}%")
                    ->orWhere('manufacturer_batch_number', 'like', "%{$search}%")
                    ->orWhereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%"));
            });
        }

        $allItems = $query->get()->map(function (BatchStockBalance $balance) use ($today) {
            $eval = $this->expiryService->evaluateBatch($balance->batch, $today);

            return [
                'id' => $balance->id,
                'batch_id' => $balance->batch_id,
                'batch_code' => $balance->batch->batch_code,
                'manufacturer_batch_number' => $balance->batch->manufacturer_batch_number,
                'manufacturing_date' => $balance->batch->manufacturing_date?->toDateString(),
                'expiry_date' => $balance->batch->expiry_date?->toDateString(),
                'batch_status' => $balance->batch->status->value,
                'product_name' => $balance->batch->variant?->product?->name ?? '—',
                'variant_name' => $balance->batch->variant?->name ?? '—',
                'variant_sku' => $balance->batch->variant?->sku ?? '',
                'warehouse_name' => $balance->warehouse?->name ?? '—',
                'quantity_on_hand' => (string) $balance->quantity_on_hand,
                'unit_short_name' => $balance->batch->variant?->baseUnit?->short_name ?? '',
                'expiry_status' => $eval['status']->value,
                'expiry_status_label' => $eval['status']->label(),
                'remaining_days' => $eval['remaining_days'],
                'is_eligible_for_sale' => $eval['is_eligible_for_sale'],
            ];
        });

        $stats = [
            'total' => $allItems->count(),
            'safe' => $allItems->where('expiry_status', ExpiryStatus::Safe->value)->count(),
            'expiring_soon' => $allItems->where('expiry_status', ExpiryStatus::ExpiringSoon->value)->count(),
            'near_expiry' => $allItems->where('expiry_status', ExpiryStatus::NearExpiry->value)->count(),
            'critical' => $allItems->where('expiry_status', ExpiryStatus::Critical->value)->count(),
            'expires_today' => $allItems->where('expiry_status', ExpiryStatus::ExpiresToday->value)->count(),
            'expired' => $allItems->where('expiry_status', ExpiryStatus::Expired->value)->count(),
            'unknown' => $allItems->where('expiry_status', ExpiryStatus::Unknown->value)->count(),
        ];

        $filtered = $expiryStatus !== '' && $expiryStatus !== 'all'
            ? $allItems->where('expiry_status', $expiryStatus)->values()
            : $allItems->values();

        return Inertia::render('Grocery::Expiry/Index', [
            'items' => $filtered,
            'stats' => $stats,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'warehouse_id' => $warehouseId ?: 'all',
                'expiry_status' => $expiryStatus ?: 'all',
            ],
        ]);
    }

    public function settings(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Expiry/Settings', [
            'settings' => $this->expiryService->resolveSettings($businessId),
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'early_warning_days' => ['required', 'integer', 'min:3', 'max:3650'],
            'near_expiry_days' => ['required', 'integer', 'min:2', 'lt:early_warning_days'],
            'critical_days' => ['required', 'integer', 'min:1', 'lt:near_expiry_days'],
            'block_expiry_day_sales' => ['required', 'boolean'],
            'min_remaining_shelf_life_days' => ['required', 'integer', 'min:0', 'max:365'],
            'default_allocation_strategy' => ['required', 'in:fefo,fifo'],
            'notifications_enabled' => ['required', 'boolean'],
            'daily_check_time' => ['required', 'string', 'max:10'],
        ]);

        ExpirySetting::updateOrCreate(
            [
                'business_id' => $businessId,
                'category_id' => null,
                'variant_id' => null,
            ],
            [
                ...$validated,
                'updated_by' => $request->user()->id,
            ],
        );

        return redirect()
            ->route('grocery.expiry.settings')
            ->with('success', 'Expiry warning settings updated.');
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $today = $this->expiryService->getBusinessToday($businessId);

        $balances = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->where('quantity_on_hand', '>', 0)
            ->with(['batch.variant.product:id,name', 'batch.variant.baseUnit:id,short_name', 'warehouse:id,name'])
            ->get();

        return response()->streamDownload(function () use ($balances, $today) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Product',
                'Variant',
                'SKU',
                'Batch Code',
                'Manufacturer Lot',
                'Manufacturing Date',
                'Expiry Date',
                'Remaining Days',
                'Warehouse',
                'Physical Quantity',
                'Unit',
                'Expiry Status',
                'Batch Status',
                'Evaluation Date',
            ]);

            foreach ($balances as $balance) {
                $eval = $this->expiryService->evaluateBatch($balance->batch, $today);
                fputcsv($handle, [
                    $balance->batch->variant?->product?->name ?? '',
                    $balance->batch->variant?->name ?? '',
                    $balance->batch->variant?->sku ?? '',
                    $balance->batch->batch_code,
                    $balance->batch->manufacturer_batch_number ?? '',
                    $balance->batch->manufacturing_date?->toDateString() ?? '',
                    $balance->batch->expiry_date?->toDateString() ?? '',
                    $eval['remaining_days'] ?? 'N/A',
                    $balance->warehouse?->name ?? '',
                    $balance->quantity_on_hand,
                    $balance->batch->variant?->baseUnit?->short_name ?? '',
                    $eval['status']->label(),
                    $balance->batch->status->label(),
                    $today->toDateString(),
                ]);
            }

            fclose($handle);
        }, 'expiry-report-'.$today->toDateString().'.csv', ['Content-Type' => 'text/csv']);
    }

    public function markNotificationRead(Request $request, ExpiryNotification $notification): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $notification->business_id === $businessId && (int) $notification->recipient_id === (int) $request->user()->id, 404);

        $notification->update(['read_at' => now()]);

        return back();
    }
}
