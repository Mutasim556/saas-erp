<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Middleware;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        $user = $request->user();
        $isTenantUser = $user && method_exists($user, 'activeBusinesses');
        $businessContext = $isTenantUser ? app(BusinessContextService::class) : null;
        $activeBusiness = $businessContext?->resolve($request);
        $shopContext = ($user && $activeBusiness) ? app(ShopContextService::class) : null;
        $activeShop = $shopContext?->resolve($request);
        $businessShops = $activeBusiness
            ? $activeBusiness->shops()
                ->where('status', ShopStatus::Active->value)
                ->orderByDesc('is_primary')
                ->orderBy('name')
                ->get()
                ->map(fn (Shop $s) => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'code' => $s->code,
                    'is_primary' => $s->is_primary,
                ])
                ->values()
                ->all()
            : [];
        $userBusinesses = ($user && method_exists($user, 'activeBusinesses'))
            ? $user->activeBusinesses()
                ->where('businesses.status', BusinessStatus::Active->value)
                ->orderBy('businesses.name')
                ->get()
                ->map(fn (Business $b) => [
                    'id' => $b->id,
                    'name' => $b->name,
                    'slug' => $b->slug,
                    'logo_url' => $b->logo ? Storage::disk('public')->url($b->logo) : null,
                ])
                ->values()
                ->all()
            : [];

        return array_merge(parent::share($request), [
            ...parent::share($request),
            'name' => config('app.name'),
            'dateTimePreferences' => app(\App\Services\DateTimePreferenceService::class)->resolve(
                $activeBusiness?->id,
                $user?->id,
                $activeBusiness?->timezone ?? 'Asia/Dhaka',
            ),
            'localization' => app(\App\Services\LocalizationService::class)->sharedPayload(
                $isTenantUser ? $user : null,
                $activeBusiness?->id,
            ),
            'erpSettings' => app(\Modules\Grocery\Services\SettingsRegistryService::class)->getSharedSettings(
                $activeBusiness?->id,
            ),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $user,
            ],
            'business' => [
                'current' => $activeBusiness ? [
                    'id' => $activeBusiness->id,
                    'name' => $activeBusiness->name,
                    'slug' => $activeBusiness->slug,
                    'logo_url' => $activeBusiness->logo ? Storage::disk('public')->url($activeBusiness->logo) : null,
                    'currency' => $activeBusiness->currency,
                    'timezone' => $activeBusiness->timezone,
                ] : null,
                'list' => $userBusinesses,
            ],
            'shop' => [
                'current' => $activeShop ? [
                    'id' => $activeShop->id,
                    'name' => $activeShop->name,
                    'code' => $activeShop->code,
                    'is_primary' => $activeShop->is_primary,
                ] : null,
                'list' => $businessShops,
            ],
        ]);
    }
}
