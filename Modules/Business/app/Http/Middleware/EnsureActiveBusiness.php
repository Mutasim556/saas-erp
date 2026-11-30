<?php

namespace Modules\Business\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Modules\Business\Services\BusinessContextService;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveBusiness
{
    public function __construct(
        private readonly BusinessContextService $contextService,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $business = $this->contextService->resolve($request);

        if (! $business) {
            return redirect()->route('business.onboarding');
        }

        $request->attributes->set('active_business', $business);

        return $next($request);
    }
}
