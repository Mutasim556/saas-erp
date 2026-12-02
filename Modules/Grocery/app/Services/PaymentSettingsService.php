<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\PaymentMethodAuditLog;

class PaymentSettingsService
{
    public function getMethodsForPos(int $businessId, ?Shop $shop = null): array
    {
        $methods = PaymentMethod::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with('defaultAccount:id,business_id,shop_id,account_type,name,account_number,status,is_default')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get()
            ->filter(function (PaymentMethod $m) use ($shop) {
                $allowed = $m->allowed_shop_ids;
                if (empty($allowed) || ! $shop) {
                    return true;
                }

                return in_array($shop->id, array_map('intval', $allowed), true);
            })
            ->values();

        $accounts = $this->getActiveReceivingAccounts($businessId, $shop);

        return [
            'payment_methods' => $methods,
            'receiving_accounts' => $accounts,
        ];
    }

    public function getActiveReceivingAccounts(int $businessId, ?Shop $shop = null)
    {
        return FinancialAccount::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->when($shop, function ($q) use ($shop) {
                $q->where(function ($sub) use ($shop) {
                    $sub->whereNull('shop_id')->orWhere('shop_id', $shop->id);
                });
            })
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get(['id', 'business_id', 'shop_id', 'account_type', 'name', 'account_number', 'is_default', 'status']);
    }

    public function saveMethod(int $businessId, User $actor, array $data, ?PaymentMethod $existing = null): PaymentMethod
    {
        return DB::transaction(function () use ($businessId, $actor, $data, $existing) {
            if (! empty($data['default_financial_account_id'])) {
                $acc = FinancialAccount::query()
                    ->where('business_id', $businessId)
                    ->find((int) $data['default_financial_account_id']);
                if (! $acc) {
                    throw ValidationException::withMessages(['default_financial_account_id' => 'Selected receiving account does not belong to this business.']);
                }
            }

            $payload = [
                'business_id' => $businessId,
                'code' => strtoupper(trim((string) $data['code'])),
                'name' => trim((string) $data['name']),
                'name_bn' => ! empty($data['name_bn']) ? trim((string) $data['name_bn']) : null,
                'method_type' => $data['method_type'],
                'icon' => $data['icon'] ?? null,
                'color' => $data['color'] ?? null,
                'requires_reference' => (bool) ($data['requires_reference'] ?? false),
                'requires_clearance' => (bool) ($data['requires_clearance'] ?? false),
                'requires_confirmation' => (bool) ($data['requires_confirmation'] ?? false),
                'requires_receiving_account' => (bool) ($data['requires_receiving_account'] ?? true),
                'default_financial_account_id' => ! empty($data['default_financial_account_id']) ? (int) $data['default_financial_account_id'] : null,
                'allowed_shop_ids' => ! empty($data['allowed_shop_ids']) ? array_values(array_map('intval', $data['allowed_shop_ids'])) : null,
                'display_order' => (int) ($data['display_order'] ?? 0),
                'status' => $data['status'] ?? ($existing?->status ?? 'active'),
            ];

            if ($existing) {
                $existing->update($payload);
                $method = $existing->fresh();
                $event = 'payment_method_updated';
            } else {
                $payload['created_by'] = $actor->id;
                $method = PaymentMethod::create($payload);
                $event = 'payment_method_created';
            }

            PaymentMethodAuditLog::create([
                'business_id' => $businessId,
                'payment_method_id' => $method->id,
                'event' => $event,
                'payload_json' => $payload,
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $method;
        });
    }

    public function saveAccount(int $businessId, User $actor, array $data, ?FinancialAccount $existing = null): FinancialAccount
    {
        return DB::transaction(function () use ($businessId, $actor, $data, $existing) {
            if (! empty($data['shop_id'])) {
                $shopExists = Shop::query()->where('business_id', $businessId)->whereKey((int) $data['shop_id'])->exists();
                if (! $shopExists) {
                    throw ValidationException::withMessages(['shop_id' => 'Selected shop does not belong to this business.']);
                }
            }

            $payload = [
                'business_id' => $businessId,
                'shop_id' => ! empty($data['shop_id']) ? (int) $data['shop_id'] : null,
                'account_type' => $data['account_type'],
                'name' => trim((string) $data['name']),
                'account_number' => ! empty($data['account_number']) ? trim((string) $data['account_number']) : null,
                'is_default' => (bool) ($data['is_default'] ?? false),
                'status' => $data['status'] ?? ($existing?->status ?? 'active'),
            ];

            if ($existing) {
                $existing->update($payload);
                $account = $existing->fresh();
                $event = 'financial_account_updated';
            } else {
                $payload['opening_balance'] = '0.000000';
                $payload['current_balance'] = '0.000000';
                $payload['is_initialized'] = true;
                $payload['allow_overdraft'] = false;
                $payload['created_by'] = $actor->id;
                $account = FinancialAccount::create($payload);
                $event = 'financial_account_created';
            }

            PaymentMethodAuditLog::create([
                'business_id' => $businessId,
                'financial_account_id' => $account->id,
                'event' => $event,
                'payload_json' => [
                    'name' => $account->name,
                    'account_type' => $account->account_type,
                    'shop_id' => $account->shop_id,
                    'status' => $account->status,
                ],
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $account;
        });
    }
}
