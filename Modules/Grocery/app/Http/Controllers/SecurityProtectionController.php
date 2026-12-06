<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Services\SecurityProtectionService;

class SecurityProtectionController extends Controller
{
    public function __construct(
        private readonly SecurityProtectionService $protectionService,
        private readonly BusinessContextService $businessContext,
    ) {}

    public function protection(Request $request): Response
    {
        $business = $this->businessContext->resolve($request);

        return Inertia::render('Grocery::Security/Protection', $this->protectionService->getProtectionDashboard($business->id));
    }

    public function dataProtection(Request $request): Response
    {
        $this->businessContext->resolve($request);

        return Inertia::render('Grocery::Security/DataProtection', [
            'domains' => $this->protectionService->getDataProtectionMatrix(),
        ]);
    }

    public function securityEvents(Request $request): Response
    {
        $business = $this->businessContext->resolve($request);

        return Inertia::render('Grocery::Security/SecurityEvents', [
            'events' => $this->protectionService->getSecurityEvents($business->id, 50),
        ]);
    }
}
