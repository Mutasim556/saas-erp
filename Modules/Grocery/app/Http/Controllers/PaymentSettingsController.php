<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\PaymentMethodAuditLog;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\PaymentSettingsService;

class PaymentSettingsController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected PaymentSettingsService $settingsService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $methods = PaymentMethod::query()
            ->where('business_id', $business->id)
            ->with('defaultAccount:id,name,account_type')
            ->orderBy('display_order')
            ->orderBy('id')
            ->paginate($perPage, ['*'], 'methods_page')
            ->withQueryString();

        $accounts = FinancialAccount::query()
            ->where('business_id', $business->id)
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->paginate($perPage, ['*'], 'accounts_page')
            ->withQueryString();

        $auditLogs = PaymentMethodAuditLog::query()
            ->where('business_id', $business->id)
            ->with('actor:id,name')
            ->latest('id')
            ->limit(40)
            ->get();

        return Inertia::render('Grocery::Settings/Payments/Index', [
            'business' => ['id' => $business->id, 'name' => $business->name],
            'methods' => $methods,
            'accounts' => $accounts,
            'allAccounts' => FinancialAccount::query()
                ->where('business_id', $business->id)
                ->where('status', 'active')
                ->orderBy('name')
                ->get(['id', 'name', 'account_type', 'shop_id']),
            'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'code']),
            'auditLogs' => $auditLogs,
            'can' => [
                'manage' => Gate::allows('create', Product::class),
            ],
        ]);
    }

    public function storeMethod(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:100'],
            'name_bn' => ['nullable', 'string', 'max:100'],
            'method_type' => ['required', 'in:cash,mobile_banking,bank,card,other'],
            'icon' => ['nullable', 'string', 'max:40'],
            'color' => ['nullable', 'string', 'max:32'],
            'requires_reference' => ['boolean'],
            'requires_clearance' => ['boolean'],
            'requires_confirmation' => ['boolean'],
            'requires_receiving_account' => ['boolean'],
            'default_financial_account_id' => ['nullable', 'integer'],
            'allowed_shop_ids' => ['nullable', 'array'],
            'allowed_shop_ids.*' => ['integer'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->settingsService->saveMethod($business->id, $request->user(), $validated);

        return back()->with('success', 'Payment method saved.');
    }

    public function updateMethod(Request $request, PaymentMethod $paymentMethod): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $paymentMethod->business_id === $business->id, 404);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:100'],
            'name_bn' => ['nullable', 'string', 'max:100'],
            'method_type' => ['required', 'in:cash,mobile_banking,bank,card,other'],
            'icon' => ['nullable', 'string', 'max:40'],
            'color' => ['nullable', 'string', 'max:32'],
            'requires_reference' => ['boolean'],
            'requires_clearance' => ['boolean'],
            'requires_confirmation' => ['boolean'],
            'requires_receiving_account' => ['boolean'],
            'default_financial_account_id' => ['nullable', 'integer'],
            'allowed_shop_ids' => ['nullable', 'array'],
            'allowed_shop_ids.*' => ['integer'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->settingsService->saveMethod($business->id, $request->user(), $validated, $paymentMethod);

        return back()->with('success', 'Payment method updated.');
    }

    public function storeAccount(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'shop_id' => ['nullable', 'integer'],
            'account_type' => ['required', 'in:cash,mobile_wallet,bank,card_settlement'],
            'name' => ['required', 'string', 'max:120'],
            'account_number' => ['nullable', 'string', 'max:80'],
            'is_default' => ['boolean'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->settingsService->saveAccount($business->id, $request->user(), $validated);

        return back()->with('success', 'Receiving account saved.');
    }

    public function updateAccount(Request $request, FinancialAccount $financialAccount): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $financialAccount->business_id === $business->id, 404);

        $validated = $request->validate([
            'shop_id' => ['nullable', 'integer'],
            'account_type' => ['required', 'in:cash,mobile_wallet,bank,card_settlement'],
            'name' => ['required', 'string', 'max:120'],
            'account_number' => ['nullable', 'string', 'max:80'],
            'is_default' => ['boolean'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $this->settingsService->saveAccount($business->id, $request->user(), $validated, $financialAccount);

        return back()->with('success', 'Receiving account updated.');
    }
}
