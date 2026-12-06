<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Services\BackupCenterService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class BackupCenterController extends Controller
{
    public function __construct(
        private readonly BackupCenterService $backupService,
        private readonly BusinessContextService $businessContext,
    ) {}

    public function index(Request $request): Response
    {
        $business = $this->businessContext->resolve($request);

        return Inertia::render('Grocery::Settings/Backups/Index', $this->backupService->getDashboardData($business->id));
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'scope' => ['required', 'in:business_data,business_full'],
            'retention_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $business = $this->businessContext->resolve($request);
        $this->backupService->createBackup($business->id, $request->user(), $validated);

        return back()->with('status', 'backup-created');
    }

    public function verify(Request $request, string $publicRef): RedirectResponse
    {
        $business = $this->businessContext->resolve($request);
        $this->backupService->verifyIntegrity($business->id, $publicRef, $request->user());

        return back();
    }

    public function restoreVerify(Request $request, string $publicRef): RedirectResponse
    {
        $business = $this->businessContext->resolve($request);
        $this->backupService->runIsolatedRestoreVerification($business->id, $publicRef, $request->user());

        return back();
    }

    public function download(Request $request, string $publicRef): BinaryFileResponse
    {
        $business = $this->businessContext->resolve($request);
        $path = $this->backupService->resolveDownloadPath($business->id, $publicRef, $request->user());

        if (! $path) {
            abort(404);
        }

        return response()->download($path, "{$publicRef}.json");
    }

    public function destroy(Request $request, string $publicRef): RedirectResponse
    {
        $business = $this->businessContext->resolve($request);
        $this->backupService->deleteBackup($business->id, $publicRef, $request->user());

        return back();
    }

    public function storeSchedule(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'frequency' => ['required', 'in:daily,weekly,monthly'],
            'execution_time' => ['nullable', 'string', 'max:10'],
            'retention_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $business = $this->businessContext->resolve($request);
        $this->backupService->saveSchedule($business->id, $request->user(), $validated);

        return back();
    }

    public function toggleSchedule(Request $request, int $id): RedirectResponse
    {
        $business = $this->businessContext->resolve($request);
        $this->backupService->toggleSchedule($business->id, $id, $request->user());

        return back();
    }
}
