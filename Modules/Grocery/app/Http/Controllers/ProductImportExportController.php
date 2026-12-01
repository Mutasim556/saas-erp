<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductImportBatch;
use Modules\Grocery\Services\ProductExportService;
use Modules\Grocery\Services\ProductImportService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ProductImportExportController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ProductImportService $importService,
        protected ProductExportService $exportService
    ) {}

    public function importPage(): Response
    {
        Gate::authorize('create', Product::class);

        return Inertia::render('Grocery::Products/Import');
    }

    public function history(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $batches = ProductImportBatch::query()
            ->forBusiness($businessId)
            ->with('uploader:id,name')
            ->latest('id')
            ->paginate(20);

        return Inertia::render('Grocery::Products/ImportHistory', [
            'batches' => $batches,
        ]);
    }

    public function template(Request $request): BinaryFileResponse
    {
        Gate::authorize('viewAny', Product::class);

        $format = $request->query('format', 'xlsx') === 'csv' ? 'csv' : 'xlsx';
        $spreadsheet = $this->exportService->buildTemplateSpreadsheet();
        $tmp = $this->exportService->writeToTempFile($spreadsheet, $format);

        return response()->download($tmp, "grocery-products-template.{$format}")->deleteFileAfterSend(true);
    }

    public function export(Request $request): BinaryFileResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $format = $request->query('format', 'xlsx') === 'csv' ? 'csv' : 'xlsx';
        $spreadsheet = $this->exportService->buildSpreadsheet($businessId);
        $tmp = $this->exportService->writeToTempFile($spreadsheet, $format);

        return response()->download($tmp, "grocery-products-export.{$format}")->deleteFileAfterSend(true);
    }

    public function execute(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,csv,txt', 'max:5120'],
            'import_mode' => ['required', Rule::in(['create_only', 'update_only', 'create_and_update'])],
        ]);

        $file = $request->file('file');
        $path = $file->store("grocery/businesses/{$businessId}/imports", 'local');
        $fullPath = Storage::disk('local')->path($path);
        $checksum = hash_file('sha256', $fullPath);

        try {
            $parsed = $this->importService->parseFile($fullPath);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['file' => $e->getMessage()]);
        }

        $batch = ProductImportBatch::create([
            'business_id' => $businessId,
            'uploaded_by' => $request->user()?->id,
            'original_filename' => $file->getClientOriginalName(),
            'storage_path' => $path,
            'checksum' => $checksum,
            'import_mode' => $data['import_mode'],
            'status' => 'uploaded',
        ]);

        $this->importService->executeBatch($batch, $parsed['rows'], (int) $request->user()?->id);

        return redirect()
            ->route('grocery.products.import-history')
            ->with('success', "Import finished: {$batch->fresh()->created_rows} created, {$batch->fresh()->updated_rows} updated, {$batch->fresh()->failed_rows} failed.");
    }
}
