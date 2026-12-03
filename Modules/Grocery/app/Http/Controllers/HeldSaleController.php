<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\HeldSale;
use Modules\Grocery\Models\HeldSaleAuditLog;
use Modules\Grocery\Models\Product;

class HeldSaleController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
    ) {}

    public function manage(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $user = $request->user();
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $tab = (string) $request->query('tab', 'all');
        $search = trim((string) $request->query('search', ''));
        $shopId = (string) $request->query('shop_id', 'all');

        $baseQuery = HeldSale::query()->where('business_id', $business->id);

        if ($search !== '') {
            $baseQuery->where(function ($q) use ($search) {
                $q->where('hold_number', 'like', "%{$search}%")
                    ->orWhere('draft_reference', 'like', "%{$search}%")
                    ->orWhere('hold_note', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_phone', 'like', "%{$search}%");
            });
        }

        if ($shopId !== 'all' && $shopId !== '') {
            $baseQuery->where('shop_id', (int) $shopId);
        }

        if ($tab === 'trash') {
            $baseQuery->onlyTrashed();
        } elseif ($tab === 'my' && $user) {
            $baseQuery->where('held_by', $user->id);
        } elseif (in_array($tab, ['held', 'in_progress', 'completed', 'cancelled', 'expired'], true)) {
            $baseQuery->where('status', $tab);
        }

        $heldSales = (clone $baseQuery)
            ->select([
                'id',
                'business_id',
                'shop_id',
                'warehouse_id',
                'hold_number',
                'draft_reference',
                'customer_id',
                'customer_name',
                'customer_phone',
                'estimated_total',
                'status',
                'held_by',
                'held_at',
                'resumed_by',
                'resumed_at',
                'hold_note',
                'sale_invoice_id',
                'updated_at',
            ])
            ->with([
                'shop:id,name',
                'warehouse:id,name',
                'heldBy:id,name',
                'resumedBy:id,name',
                'saleInvoice:id,invoice_number,final_total',
            ])
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $todayDhaka = Carbon::now('Asia/Dhaka')->toDateString();
        $userId = (int) ($user?->id ?? 0);
        $agg = HeldSale::query()
            ->where('business_id', $business->id)
            ->selectRaw("
                SUM(CASE WHEN status IN ('held', 'in_progress') THEN 1 ELSE 0 END) as active_held,
                COALESCE(SUM(CASE WHEN status IN ('held', 'in_progress') THEN estimated_total ELSE 0 END), 0) as total_held_value,
                SUM(CASE WHEN status IN ('held', 'in_progress') AND held_by = ? THEN 1 ELSE 0 END) as my_held_sales,
                SUM(CASE WHEN DATE(resumed_at) = ? THEN 1 ELSE 0 END) as resumed_today,
                SUM(CASE WHEN status = 'completed' AND DATE(updated_at) = ? THEN 1 ELSE 0 END) as completed_today,
                SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) as expired_sales
            ", [$userId, $todayDhaka, $todayDhaka])
            ->first();

        $kpis = [
            'active_held' => (int) ($agg->active_held ?? 0),
            'total_held_value' => number_format((float) ($agg->total_held_value ?? 0), 2, '.', ''),
            'my_held_sales' => $user ? (int) ($agg->my_held_sales ?? 0) : 0,
            'resumed_today' => (int) ($agg->resumed_today ?? 0),
            'completed_today' => (int) ($agg->completed_today ?? 0),
            'expired_sales' => (int) ($agg->expired_sales ?? 0),
        ];

        return Inertia::render('Grocery::HeldSales/Index', [
            'heldSales' => $heldSales,
            'kpis' => $kpis,
            'filters' => [
                'tab' => $tab,
                'search' => $search,
                'shop_id' => $shopId,
                'per_page' => $perPage,
            ],
            'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $search = trim((string) $request->query('search', ''));
        $myOnly = $request->boolean('my_only', false);

        $heldSales = HeldSale::query()
            ->where('business_id', $business->id)
            ->when($shop && ! $request->boolean('all_shops'), fn ($q) => $q->where('shop_id', $shop->id))
            ->whereIn('status', ['held', 'in_progress'])
            ->when($myOnly && $request->user(), fn ($q) => $q->where('held_by', $request->user()->id))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sq) use ($search) {
                    $sq->where('hold_number', 'like', "%{$search}%")
                        ->orWhere('customer_name', 'like', "%{$search}%")
                        ->orWhere('customer_phone', 'like', "%{$search}%")
                        ->orWhere('hold_note', 'like', "%{$search}%");
                });
            })
            ->with(['heldBy:id,name', 'resumedBy:id,name', 'shop:id,name'])
            ->orderByDesc('id')
            ->get();

        return response()->json(['held_sales' => $heldSales]);
    }

    public function show(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $heldSale->load([
            'shop:id,name',
            'warehouse:id,name',
            'customer:id,name,customer_code,primary_phone',
            'heldBy:id,name',
            'originalCashier:id,name',
            'resumedBy:id,name',
            'cancelledBy:id,name',
            'saleInvoice:id,invoice_number,final_total',
            'auditLogs.actor:id,name',
        ]);

        return response()->json(['held_sale' => $heldSale]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'held_sale_id' => ['nullable', 'integer'],
            'warehouse_id' => ['nullable', 'integer'],
            'draft_reference' => ['nullable', 'string', 'max:64'],
            'hold_note' => ['nullable', 'string', 'max:255'],
            'customer_id' => ['nullable', 'integer'],
            'customer_name' => ['nullable', 'string', 'max:191'],
            'customer_phone' => ['nullable', 'string', 'max:32'],
            'pricing_mode' => ['required', 'in:retail,wholesale'],
            'items_count' => ['required', 'integer', 'min:1'],
            'estimated_total' => ['required', 'numeric', 'min:0'],
            'cart_snapshot_json' => ['required', 'array'],
        ]);

        $held = DB::transaction(function () use ($business, $shop, $request, $validated) {
            if (! empty($validated['held_sale_id'])) {
                $existing = HeldSale::query()
                    ->where('business_id', $business->id)
                    ->lockForUpdate()
                    ->findOrFail((int) $validated['held_sale_id']);

                $existing->update([
                    'warehouse_id' => $validated['warehouse_id'] ?? $existing->warehouse_id,
                    'customer_id' => $validated['customer_id'] ?? null,
                    'customer_name' => $validated['customer_name'] ?? 'Walk-in Customer',
                    'customer_phone' => $validated['customer_phone'] ?? null,
                    'hold_note' => $validated['hold_note'] ?? $existing->hold_note,
                    'pricing_mode' => $validated['pricing_mode'],
                    'items_count' => (int) $validated['items_count'],
                    'estimated_total' => number_format((float) $validated['estimated_total'], 2, '.', ''),
                    'cart_snapshot_json' => $validated['cart_snapshot_json'],
                    'status' => 'held',
                    'held_by' => $request->user()?->id,
                    'resumed_by' => null,
                    'held_at' => now('Asia/Dhaka'),
                    'version' => $existing->version + 1,
                ]);

                HeldSaleAuditLog::create([
                    'business_id' => $business->id,
                    'held_sale_id' => $existing->id,
                    'actor_id' => $request->user()?->id,
                    'event' => 'reheld',
                    'notes' => $validated['hold_note'] ?? 'Re-held sale preserving original reference',
                ]);

                return $existing->fresh();
            }

            $nextSeq = (int) HeldSale::query()
                ->where('business_id', $business->id)
                ->lockForUpdate()
                ->count() + 1;

            $holdNumber = 'HLD-' . str_pad((string) $nextSeq, 6, '0', STR_PAD_LEFT);

            $created = HeldSale::query()->create([
                'business_id' => $business->id,
                'shop_id' => $shop->id,
                'warehouse_id' => $validated['warehouse_id'] ?? null,
                'customer_id' => $validated['customer_id'] ?? null,
                'hold_number' => $holdNumber,
                'draft_reference' => $validated['draft_reference'] ?? null,
                'hold_note' => $validated['hold_note'] ?? null,
                'customer_name' => $validated['customer_name'] ?? 'Walk-in Customer',
                'customer_phone' => $validated['customer_phone'] ?? null,
                'pricing_mode' => $validated['pricing_mode'],
                'items_count' => (int) $validated['items_count'],
                'estimated_total' => number_format((float) $validated['estimated_total'], 2, '.', ''),
                'cart_snapshot_json' => $validated['cart_snapshot_json'],
                'status' => 'held',
                'held_by' => $request->user()?->id,
                'original_cashier_id' => $request->user()?->id,
                'held_at' => now('Asia/Dhaka'),
                'expires_at' => now('Asia/Dhaka')->addHours(24),
                'version' => 1,
            ]);

            HeldSaleAuditLog::create([
                'business_id' => $business->id,
                'held_sale_id' => $created->id,
                'actor_id' => $request->user()?->id,
                'event' => 'held',
                'notes' => $validated['hold_note'] ?? null,
            ]);

            return $created;
        });

        return response()->json(['held_sale' => $held], 201);
    }

    public function updateNotes(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $validated = $request->validate(['hold_note' => ['nullable', 'string', 'max:255']]);
        $heldSale->update(['hold_note' => $validated['hold_note'] ?? null]);

        HeldSaleAuditLog::create([
            'business_id' => $business->id,
            'held_sale_id' => $heldSale->id,
            'actor_id' => $request->user()?->id,
            'event' => 'notes_updated',
            'notes' => $validated['hold_note'] ?? null,
        ]);

        return response()->json(['held_sale' => $heldSale]);
    }

    public function resume(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $resumed = DB::transaction(function () use ($heldSale, $business, $request) {
            $locked = HeldSale::query()
                ->where('business_id', $business->id)
                ->lockForUpdate()
                ->findOrFail($heldSale->id);

            if ($locked->status === 'in_progress' && (int) $locked->resumed_by !== (int) $request->user()?->id) {
                abort(409, 'This held sale is currently being resumed by another cashier.');
            }
            if (! in_array($locked->status, ['held', 'in_progress'], true)) {
                abort(422, 'Held sale is no longer active.');
            }

            $locked->update([
                'status' => 'in_progress',
                'resumed_by' => $request->user()?->id,
                'resumed_at' => now('Asia/Dhaka'),
                'version' => $locked->version + 1,
            ]);

            HeldSaleAuditLog::create([
                'business_id' => $business->id,
                'held_sale_id' => $locked->id,
                'actor_id' => $request->user()?->id,
                'event' => 'resumed',
            ]);

            return $locked->fresh();
        });

        return response()->json(['held_sale' => $resumed]);
    }

    public function cancel(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);
        abort_unless(in_array($heldSale->status, ['held', 'in_progress'], true), 422, 'Only active held sales can be cancelled.');

        $reason = trim((string) $request->input('reason', 'Cancelled by cashier'));
        $heldSale->update([
            'status' => 'cancelled',
            'cancelled_by' => $request->user()?->id,
            'cancelled_at' => now('Asia/Dhaka'),
            'cancel_reason' => $reason,
        ]);

        HeldSaleAuditLog::create([
            'business_id' => $business->id,
            'held_sale_id' => $heldSale->id,
            'actor_id' => $request->user()?->id,
            'event' => 'cancelled',
            'notes' => $reason,
        ]);

        return response()->json(['held_sale' => $heldSale]);
    }

    public function recover(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);
        abort_unless($heldSale->status === 'expired', 422, 'Only expired held sales can be recovered.');

        $heldSale->update([
            'status' => 'held',
            'expires_at' => now('Asia/Dhaka')->addHours(24),
        ]);

        HeldSaleAuditLog::create([
            'business_id' => $business->id,
            'held_sale_id' => $heldSale->id,
            'actor_id' => $request->user()?->id,
            'event' => 'recovered',
        ]);

        return response()->json(['held_sale' => $heldSale]);
    }

    public function complete(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $validated = $request->validate([
            'sale_invoice_id' => ['nullable', 'integer'],
        ]);

        $heldSale->update([
            'status' => 'completed',
            'sale_invoice_id' => $validated['sale_invoice_id'] ?? $heldSale->sale_invoice_id,
        ]);

        HeldSaleAuditLog::create([
            'business_id' => $business->id,
            'held_sale_id' => $heldSale->id,
            'actor_id' => $request->user()?->id,
            'event' => 'completed',
            'metadata_json' => ['sale_invoice_id' => $heldSale->sale_invoice_id],
        ]);

        return response()->json(['held_sale' => $heldSale]);
    }

    public function printable(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $heldSale->loadMissing(['shop:id,name', 'warehouse:id,name', 'heldBy:id,name']);
        $snap = is_array($heldSale->cart_snapshot_json) ? $heldSale->cart_snapshot_json : [];

        return response()->json([
            'document' => [
                'id' => $heldSale->id,
                'document_type' => 'held_sale',
                'reference_number' => $heldSale->hold_number,
                'draft_reference' => $heldSale->draft_reference,
                'status' => $heldSale->status,
                'watermark' => $heldSale->status === 'cancelled'
                    ? 'CANCELLED'
                    : 'HELD SALE — NOT A VALID SALES INVOICE',
                'held_at' => $heldSale->held_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i') ?? '',
                'business' => [
                    'name' => $business->name,
                    'address' => $business->address ?? '',
                    'phone' => $business->phone ?? '',
                    'shop_name' => $heldSale->shop?->name ?? '',
                    'warehouse_name' => $heldSale->warehouse?->name ?? '',
                ],
                'customer' => [
                    'name' => $heldSale->customer_name ?: 'Walk-in Customer',
                    'phone' => $heldSale->customer_phone ?? '',
                ],
                'cashier' => $heldSale->heldBy?->name ?? 'System',
                'items' => $snap['items'] ?? [],
                'estimated_total' => (string) $heldSale->estimated_total,
                'hold_note' => $heldSale->hold_note,
            ],
        ]);
    }

    public function destroy(Request $request, HeldSale $heldSale): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $heldSale->business_id === $business->id, 404);

        $reason = trim((string) $request->input('reason', '')) ?: null;

        DB::transaction(function () use ($heldSale, $business, $request, $reason) {
            $locked = HeldSale::query()
                ->where('business_id', $business->id)
                ->lockForUpdate()
                ->findOrFail($heldSale->id);

            if ($locked->status === 'completed' || $locked->sale_invoice_id !== null) {
                abort(422, 'Completed held sales or sales linked to a posted invoice cannot be deleted.');
            }

            if ($locked->status === 'in_progress' && (int) $locked->resumed_by !== (int) $request->user()?->id) {
                abort(409, 'This held sale is currently being edited by another cashier.');
            }

            $locked->update([
                'previous_status' => $locked->status,
                'deleted_by' => $request->user()?->id,
                'delete_reason' => $reason,
            ]);
            $locked->delete();

            HeldSaleAuditLog::create([
                'business_id' => $business->id,
                'held_sale_id' => $locked->id,
                'actor_id' => $request->user()?->id,
                'event' => 'deleted',
                'metadata_json' => ['previous_status' => $locked->previous_status, 'reason' => $reason],
            ]);
        });

        return response()->json(['message' => "Held sale {$heldSale->hold_number} moved to Trash."]);
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $ids = array_values(array_filter(array_map('intval', (array) $request->input('ids', []))));
        $reason = trim((string) $request->input('reason', '')) ?: 'Bulk deleted';

        $deleted = 0;
        $skipped = 0;

        DB::transaction(function () use ($ids, $business, $request, $reason, &$deleted, &$skipped) {
            $records = HeldSale::query()
                ->where('business_id', $business->id)
                ->whereIn('id', $ids)
                ->lockForUpdate()
                ->get();

            foreach ($records as $locked) {
                if ($locked->status === 'completed' || $locked->sale_invoice_id !== null) {
                    $skipped++;
                    continue;
                }
                if ($locked->status === 'in_progress' && (int) $locked->resumed_by !== (int) $request->user()?->id) {
                    $skipped++;
                    continue;
                }
                $locked->update([
                    'previous_status' => $locked->status,
                    'deleted_by' => $request->user()?->id,
                    'delete_reason' => $reason,
                ]);
                $locked->delete();
                $deleted++;
            }
        });

        return response()->json([
            'deleted' => $deleted,
            'skipped' => $skipped,
            'message' => "{$deleted} held sale(s) moved to Trash" . ($skipped > 0 ? " ({$skipped} protected/skipped)." : '.'),
        ]);
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $restored = DB::transaction(function () use ($id, $business, $request) {
            $locked = HeldSale::onlyTrashed()
                ->where('business_id', $business->id)
                ->lockForUpdate()
                ->findOrFail($id);

            $targetStatus = in_array($locked->previous_status, ['held', 'cancelled', 'expired'], true)
                ? $locked->previous_status
                : 'held';

            $locked->restore();
            $locked->update([
                'status' => $targetStatus,
                'deleted_by' => null,
                'delete_reason' => null,
            ]);

            HeldSaleAuditLog::create([
                'business_id' => $business->id,
                'held_sale_id' => $locked->id,
                'actor_id' => $request->user()?->id,
                'event' => 'restored',
                'metadata_json' => ['restored_status' => $targetStatus],
            ]);

            return $locked;
        });

        return response()->json([
            'message' => "Held sale {$restored->hold_number} restored.",
            'held_sale' => $restored,
        ]);
    }
}
