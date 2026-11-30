<?php

namespace Modules\Business\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Modules\Business\Services\ShopContextService;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveShop
{
    public function __construct(
        private readonly ShopContextService $shopContext,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $shop = $this->shopContext->resolve($request);

        if (! $shop) {
            return redirect()->route('business.shops.index')
                ->with('error', 'Please select or create an active shop to continue.');
        }

        $request->attributes->set('active_shop', $shop);

        return $next($request);
    }
}
