<?php

namespace Modules\Business\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Modules\Business\Services\BusinessContextService;
use Symfony\Component\HttpFoundation\Response;

class VerifyBusinessContext
{
    public function __construct(
        private readonly BusinessContextService $businessContext,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->filled('context_business_id')) {
            $activeBusiness = $this->businessContext->resolve($request);
            $submittedId = (int) $request->input('context_business_id');

            if (! $activeBusiness || $activeBusiness->id !== $submittedId) {
                return back()->withErrors([
                    'context_business_id' => 'Your active business context has changed. Please reload the page and try again.',
                ]);
            }
        }

        return $next($request);
    }
}
