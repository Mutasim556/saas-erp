<?php

namespace Modules\Business\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Http\Requests\StoreBusinessRequest;
use Modules\Business\Services\BusinessContextService;

class BusinessOnboardingController extends Controller
{
    public function index(Request $request, BusinessContextService $contextService): Response|RedirectResponse
    {
        if ($contextService->resolve($request)) {
            return redirect()->route('grocery.dashboard');
        }

        return Inertia::render('Business::Onboarding/Index');
    }

    public function store(StoreBusinessRequest $request, CreateBusinessAction $action): RedirectResponse
    {
        $action->execute($request->user(), $request->validated(), $request);

        return redirect()->route('grocery.dashboard')->with('success', 'Business created successfully.');
    }
}
