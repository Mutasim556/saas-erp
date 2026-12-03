<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\CashierShift;
use Modules\Grocery\Models\CashRegister;
use Modules\Grocery\Models\CashRegisterMovement;
use Modules\Grocery\Services\CashRegisterService;

class CashRegisterController extends Controller
{
    public function __construct(
        protected CashRegisterService $service,
        protected BusinessContextService $businessContext
    ) {}

    protected function resolveBusinessId(Request $request): int
    {
        $business = $this->businessContext->resolve($request);
        abort_unless($business, 403, 'No authorized active business selected.');

        return $business->id;
    }

    private function isOwner(int $businessId): bool
    {
        return DB::table('business_users')->where([
            'business_id' => $businessId,
            'user_id' => Auth::id(),
            'role' => 'owner',
            'status' => 'active',
        ])->exists();
    }

    private function perPage(Request $request): int
    {
        return (int) ($request->validate(['per_page' => 'sometimes|in:10,25,50,100'])['per_page'] ?? 10);
    }

    public function index(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $registers = CashRegister::query()
            ->where('business_id', $businessId)
            ->with(['activeShift.cashier:id,name'])
            ->orderBy('name')
            ->get();

        $openShifts = CashierShift::query()
            ->where('business_id', $businessId)
            ->when(!$this->isOwner($businessId), fn ($query) => $query->where('cashier_id', Auth::id()))
            ->whereIn('status', ['open', 'closing'])
            ->with(['register:id,name,code', 'cashier:id,name'])
            ->latest('opened_at')
            ->get();

        $expectedDrawerCash = (float) $openShifts->sum('expected_closing_cash');
        $cashReceived = (float) $openShifts->sum('cash_in_total');
        $cashPaidOut = (float) $openShifts->sum('cash_out_total');
        $unresolvedDifferences = CashierShift::query()
            ->where('business_id', $businessId)
            ->where('status', 'closed')
            ->whereNull('approved_at')
            ->when(!$this->isOwner($businessId), fn ($query) => $query->where('cashier_id', Auth::id()))
            ->whereIn('reconciliation_status', ['shortage', 'overage'])
            ->count();

        $shops = DB::table('shops')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name']);

        $accounts = DB::table('grocery_financial_accounts')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->where('account_type', 'cash')
            ->orderBy('name')
            ->get(['id', 'name', 'account_type']);

        return Inertia::render('Grocery::CashRegisters/Index', [
            'registers' => $registers,
            'openShifts' => $openShifts,
            'kpis' => [
                'totalRegisters' => $registers->count(),
                'openShifts' => $openShifts->count(),
                'expectedDrawerCash' => $expectedDrawerCash,
                'cashReceived' => $cashReceived,
                'cashPaidOut' => $cashPaidOut,
                'unresolvedDifferences' => $unresolvedDifferences,
            ],
            'shops' => $shops,
            'accounts' => $accounts,
            'canManage' => $this->isOwner($businessId),
            'actorId' => Auth::id(),
            'activeShopId' => app(\Modules\Business\Services\ShopContextService::class)->resolve($request)?->id,
        ]);
    }

    public function registers(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        abort_unless($this->isOwner($businessId), 403);

        $registers = CashRegister::query()
            ->where('business_id', $businessId)
            ->withCount('shifts')
            ->orderBy('name')
            ->get();

        $shops = DB::table('shops')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name']);

        $accounts = DB::table('grocery_financial_accounts')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->where('account_type', 'cash')
            ->orderBy('name')
            ->get(['id', 'name', 'account_type']);

        return Inertia::render('Grocery::CashRegisters/Registers', [
            'registers' => $registers,
            'shops' => $shops,
            'accounts' => $accounts,
        ]);
    }

    public function storeRegister(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        abort_unless($this->isOwner($businessId), 403);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'code' => 'nullable|string|max:50',
            'shop_id' => ['nullable', 'integer', Rule::exists('shops', 'id')
                ->where('business_id', $businessId)->where('status', 'active')],
            'financial_account_id' => ['nullable', 'integer', Rule::exists('grocery_financial_accounts', 'id')
                ->where('business_id', $businessId)->where('account_type', 'cash')->where('status', 'active')
                ->where(fn ($query) => $query->whereNull('shop_id')->orWhere('shop_id', $request->input('shop_id')))],
            'default_opening_float' => 'nullable|numeric|min:0',
            'max_drawer_balance' => 'nullable|numeric|min:0',
            'is_active' => 'boolean',
        ]);

        $code = strtoupper(trim((string) ($validated['code'] ?? '')));
        if ($code === '') {
            $code = 'REG-' . str_pad((string) (CashRegister::where('business_id', $businessId)->count() + 1), 2, '0', STR_PAD_LEFT);
        }

        CashRegister::create([
            'business_id' => $businessId,
            'shop_id' => $validated['shop_id'] ?? null,
            'financial_account_id' => $validated['financial_account_id'] ?? null,
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'code' => $code,
            'default_opening_float' => (float) ($validated['default_opening_float'] ?? 0),
            'max_drawer_balance' => $validated['max_drawer_balance'] ?? null,
            'status' => ($validated['is_active'] ?? true) ? 'available' : 'inactive',
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'created_by' => Auth::id(),
        ]);

        return back()->with('success', 'Cash register created.');
    }

    public function updateRegister(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        abort_unless($this->isOwner($businessId), 403);
        $register = CashRegister::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'shop_id' => ['nullable', 'integer', Rule::exists('shops', 'id')
                ->where('business_id', $businessId)->where('status', 'active')],
            'financial_account_id' => ['nullable', 'integer', Rule::exists('grocery_financial_accounts', 'id')
                ->where('business_id', $businessId)->where('account_type', 'cash')->where('status', 'active')
                ->where(fn ($query) => $query->whereNull('shop_id')->orWhere('shop_id', $request->input('shop_id')))],
            'default_opening_float' => 'nullable|numeric|min:0',
            'max_drawer_balance' => 'nullable|numeric|min:0',
            'is_active' => 'boolean',
        ]);

        DB::transaction(function () use ($register, $validated) {
            $register = CashRegister::query()->lockForUpdate()->findOrFail($register->id);
            abort_if($register->activeShift()->exists(), 422, 'Close the active shift before editing this register.');
            $validated['status'] = ($validated['is_active'] ?? $register->is_active) ? 'available' : 'inactive';
            $register->update($validated);
        });

        return back()->with('success', 'Cash register updated.');
    }

    public function history(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $shifts = CashierShift::query()
            ->where('business_id', $businessId)
            ->when(!$this->isOwner($businessId), fn ($query) => $query->where('cashier_id', Auth::id()))
            ->with(['register:id,name,code', 'cashier:id,name'])
            ->latest('opened_at')->orderByDesc('id')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return Inertia::render('Grocery::CashRegisters/History', [
            'shifts' => $shifts,
            'canApprove' => $this->isOwner($businessId),
            'actorId' => Auth::id(),
        ]);
    }

    public function movements(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $movements = CashRegisterMovement::query()
            ->where('business_id', $businessId)
            ->when(!$this->isOwner($businessId), fn ($query) => $query->whereHas('shift', fn ($shift) => $shift->where('cashier_id', Auth::id())))
            ->with(['register:id,name,code', 'shift:id,shift_ref'])
            ->latest('movement_at')->orderByDesc('id')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return Inertia::render('Grocery::CashRegisters/Movements', [
            'movements' => $movements,
        ]);
    }

    public function openShift(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $validated = $request->validate([
            'cash_register_id' => 'required|integer',
            'opening_cash' => 'required|numeric|min:0',
            'opening_source' => 'nullable|in:carried_forward,account_transfer,initial_float',
            'denominations' => 'nullable|array',
            'notes' => 'nullable|string|max:500',
        ]);

        $register = CashRegister::query()->where('business_id', $businessId)->findOrFail($validated['cash_register_id']);
        $activeShop = app(\Modules\Business\Services\ShopContextService::class)->resolve($request);
        abort_unless(
            $register->shop_id !== null
                ? (int) $register->shop_id === $activeShop?->id
                : $this->isOwner($businessId),
            403,
        );
        $validated['expected_shop_id'] = $register->shop_id;
        $this->service->openShift($businessId, (int) Auth::id(), $validated);

        return back()->with('success', 'Cash register shift opened.');
    }

    public function cashIn(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $shift = CashierShift::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'reason' => 'required|string|max:255',
            'request_id' => 'sometimes|uuid',
            'notes' => 'nullable|string|max:500',
        ]);

        if (isset($validated['request_id'])) {
            $validated['movement_ref'] = 'DRAWER-' . $validated['request_id'];
        }

        $this->service->recordCashMovement($shift, (int) Auth::id(), 'in', $validated);

        return back()->with('success', 'Cash In recorded.');
    }

    public function cashOut(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $shift = CashierShift::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'reason' => 'required|string|max:255',
            'request_id' => 'sometimes|uuid',
            'notes' => 'nullable|string|max:500',
        ]);

        if (isset($validated['request_id'])) {
            $validated['movement_ref'] = 'DRAWER-' . $validated['request_id'];
        }

        $this->service->recordCashMovement($shift, (int) Auth::id(), 'out', $validated);

        return back()->with('success', 'Cash Out recorded.');
    }

    public function countCash(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $shift = CashierShift::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'counted_total' => 'required|numeric|min:0',
            'denominations' => 'nullable|array',
            'notes' => 'nullable|string|max:500',
        ]);

        $this->service->recordCount($shift, (int) Auth::id(), $validated);

        return back()->with('success', 'Cash count recorded.');
    }

    public function closeShift(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $shift = CashierShift::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'counted_closing_cash' => 'required|numeric|min:0',
            'closing_disposition' => 'nullable|in:retain_float,transfer_excess,handover',
            'denominations' => 'nullable|array',
            'notes' => 'nullable|string|max:500',
        ]);

        $this->service->closeShift($shift, (int) Auth::id(), $validated);

        return back()->with('success', 'Cash register shift closed.');
    }
    public function approveVariance(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $shift = CashierShift::query()->where('business_id', $businessId)->findOrFail($id);
        $this->service->approveVariance($shift, (int) Auth::id());

        return back()->with('success', 'Cash variance approved.');
    }
}
