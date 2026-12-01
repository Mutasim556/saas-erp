<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\BarcodeSymbology;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\BarcodeLookupService;
use Modules\Grocery\Services\BarcodeService;

class BarcodeController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected BarcodeService $barcodeService,
        protected BarcodeLookupService $lookupService
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Barcode::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $source = (string) $request->query('source', 'all');
        $status = (string) $request->query('status', 'all');

        $query = Barcode::query()
            ->forBusiness($businessId)
            ->with(['variant.product', 'variantUnit.unit'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('barcode', 'like', "%{$search}%")
                    ->orWhereHas('variant', fn ($v) => $v->where('name', 'like', "%{$search}%")->orWhere('sku', 'like', "%{$search}%"));
            });
        }

        if ($source !== '' && $source !== 'all') {
            $query->where('source', $source);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } else {
            $query->where('status', '!=', CategoryStatus::Archived->value);
        }

        $barcodes = $query->paginate(20)->withQueryString();

        $all = Barcode::query()->forBusiness($businessId);
        $stats = [
            'total' => (clone $all)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'manufacturer' => (clone $all)->where('source', 'manufacturer')->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'internal' => (clone $all)->where('source', 'internal')->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'active' => (clone $all)->where('status', CategoryStatus::Active->value)->count(),
        ];

        return Inertia::render('Grocery::Barcodes/Index', [
            'barcodes' => $barcodes,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'source' => $source,
                'status' => $status,
            ],
            'can' => [
                'create' => Gate::allows('create', Barcode::class),
                'update' => Gate::allows('create', Barcode::class),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Barcode::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $variants = ProductVariant::query()
            ->forBusiness($businessId)
            ->active()
            ->with(['variantUnits.unit'])
            ->orderBy('name')
            ->get(['id', 'name', 'sku', 'code']);

        return Inertia::render('Grocery::Barcodes/Create', [
            'variants' => $variants,
            'symbologies' => BarcodeSymbology::options(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Barcode::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'variant_id' => ['required', 'integer'],
            'variant_unit_id' => ['required', 'integer'],
            'source' => ['required', Rule::in(['manufacturer', 'internal'])],
            'symbology' => ['required', Rule::enum(BarcodeSymbology::class)],
            'barcode' => ['nullable', 'string', 'max:100'],
            'is_primary' => ['boolean'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $variant = ProductVariant::query()->forBusiness($businessId)->findOrFail($data['variant_id']);
        $variantUnit = VariantUnit::query()->forBusiness($businessId)->where('variant_id', $variant->id)->findOrFail($data['variant_unit_id']);

        try {
            if ($data['source'] === 'internal') {
                $this->barcodeService->generateInternalBarcode(
                    $variant,
                    $variantUnit,
                    (bool) ($data['is_primary'] ?? false),
                    $request->user()?->id
                );
            } else {
                $this->barcodeService->assignManufacturerBarcode(
                    $variant,
                    $variantUnit,
                    (string) ($data['barcode'] ?? ''),
                    $data['symbology'],
                    (bool) ($data['is_primary'] ?? false),
                    $data['description'] ?? null,
                    $request->user()?->id
                );
            }
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['barcode' => $e->getMessage()])->withInput();
        }

        return redirect()->route('grocery.barcodes.index')->with('success', 'Barcode assigned successfully.');
    }

    public function updateStatus(Request $request, Barcode $barcode): RedirectResponse
    {
        Gate::authorize('update', $barcode);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $barcode->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Barcode status updated.');
    }

    public function generateMissing(Request $request): RedirectResponse
    {
        Gate::authorize('create', Barcode::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $variants = ProductVariant::query()
            ->forBusiness($businessId)
            ->active()
            ->whereDoesntHave('variantUnits', fn ($q) => $q->whereIn('id', Barcode::query()->forBusiness($businessId)->select('variant_unit_id')))
            ->with('variantUnits')
            ->get();

        $created = 0;
        foreach ($variants as $variant) {
            $unit = $variant->variantUnits->first();
            if ($unit) {
                $this->barcodeService->generateInternalBarcode($variant, $unit, true, $request->user()?->id);
                $created++;
            }
        }

        return back()->with('success', "Generated {$created} internal primary barcodes.");
    }

    public function lookupPage(): Response
    {
        Gate::authorize('viewAny', Barcode::class);

        return Inertia::render('Grocery::Barcodes/Lookup');
    }

    public function lookup(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Barcode::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $barcode = (string) $request->input('barcode', '');

        try {
            $result = $this->lookupService->lookup($businessId, $barcode);

            return response()->json(['ok' => true, 'result' => $result]);
        } catch (InvalidArgumentException $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()], 422);
        }
    }
}
