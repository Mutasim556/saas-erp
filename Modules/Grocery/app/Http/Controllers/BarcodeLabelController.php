<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Models\BarcodeLabelTemplate;
use Modules\Grocery\Models\BarcodePrinterProfile;
use Modules\Grocery\Models\BarcodePrintJob;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\BarcodeLabelService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BarcodeLabelController extends Controller
{
    public function __construct(
        protected BarcodeLabelService $barcodeService
    ) {}

    protected function businessId(Request $request): int
    {
        return (int) ($request->session()->get('active_business_id')
            ?? $request->user()?->businesses()->value('businesses.id')
            ?? 1);
    }

    public function index(Request $request): Response
    {
        $businessId = $this->businessId($request);
        $this->barcodeService->seedDefaultTemplates($businessId, $request->user()?->id);

        $perPage = in_array((int) $request->input('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->input('per_page', 10)
            : 10;

        $hasBarcodesTable = Schema::hasTable('grocery_product_barcodes');
        $hasBarcodeCol = Schema::hasColumn('grocery_product_variants', 'barcode');
        $search = trim((string) $request->input('search', ''));

        $variantsQuery = ProductVariant::where('business_id', $businessId)
            ->with(['product:id,name,name_bn,code,category_id', 'baseUnit:id,name,short_name'])
            ->when($search, function ($q) use ($search, $hasBarcodeCol) {
                $q->where(function ($sub) use ($search, $hasBarcodeCol) {
                    $sub->where('sku', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%")
                        ->orWhereHas('product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"));
                    if ($hasBarcodeCol) {
                        $sub->orWhere('barcode', 'like', "%{$search}%");
                    }
                });
            });

        $variants = $variantsQuery->orderByDesc('id')->paginate($perPage)->withQueryString();

        if ($hasBarcodesTable) {
            $variantIds = $variants->getCollection()->pluck('id')->all();
            $barcodeMap = DB::table('grocery_product_barcodes')
                ->where('business_id', $businessId)
                ->whereIn('variant_id', $variantIds)
                ->where('is_active', true)
                ->pluck('barcode', 'variant_id');
            $variants->getCollection()->transform(function ($v) use ($barcodeMap) {
                $v->barcode = $v->barcode ?? ($barcodeMap[$v->id] ?? null);
                return $v;
            });
        }

        $totalVariants = ProductVariant::where('business_id', $businessId)->count();
        if ($hasBarcodesTable) {
            $withBarcode = DB::table('grocery_product_barcodes')
                ->where('business_id', $businessId)
                ->where('is_active', true)
                ->distinct('variant_id')
                ->count('variant_id');
        } elseif ($hasBarcodeCol) {
            $withBarcode = ProductVariant::where('business_id', $businessId)->whereNotNull('barcode')->where('barcode', '!=', '')->count();
        } else {
            $withBarcode = 0;
        }

        $kpis = [
            'with_barcodes' => $withBarcode,
            'missing_barcodes' => max(0, $totalVariants - $withBarcode),
            'active_templates' => BarcodeLabelTemplate::where('business_id', $businessId)->where('is_active', true)->count(),
            'labels_generated' => (int) BarcodePrintJob::where('business_id', $businessId)->sum('total_labels'),
            'print_jobs' => BarcodePrintJob::where('business_id', $businessId)->count(),
            'confirmed_jobs' => BarcodePrintJob::where('business_id', $businessId)->where('status', 'user_confirmed')->count(),
        ];

        return Inertia::render('Grocery::BarcodeLabels/Index', [
            'variants' => $variants,
            'kpis' => $kpis,
            'templates' => BarcodeLabelTemplate::where('business_id', $businessId)->orderByDesc('is_default')->orderBy('name')->get(),
            'printers' => BarcodePrinterProfile::where('business_id', $businessId)->orderByDesc('is_default')->orderBy('name')->get(),
            'jobs' => BarcodePrintJob::where('business_id', $businessId)->with(['template:id,name', 'printerProfile:id,name', 'requester:id,name'])->orderByDesc('id')->limit(25)->get(),
            'filters' => [
                'search' => $search,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $businessId = $this->businessId($request);
        $this->barcodeService->seedDefaultTemplates($businessId, $request->user()?->id);

        $products = Product::where('business_id', $businessId)
            ->with(['variants:id,product_id,name,sku', 'baseUnit:id,name,short_name'])
            ->select('id', 'name', 'name_bn', 'code', 'base_unit_id')
            ->orderBy('name')
            ->get();

        $initialVariant = null;
        if ($vid = $request->input('variant_id')) {
            $v = ProductVariant::where('business_id', $businessId)->find($vid);
            if ($v) {
                $bc = Schema::hasTable('grocery_product_barcodes')
                    ? DB::table('grocery_product_barcodes')->where('business_id', $businessId)->where('variant_id', $v->id)->where('is_active', true)->value('barcode')
                    : null;
                $initialVariant = [
                    'product_id' => $v->product_id,
                    'variant_id' => $v->id,
                    'barcode' => $bc ?? $v->barcode ?? $v->sku,
                ];
            }
        }

        return Inertia::render('Grocery::BarcodeLabels/Create', [
            'products' => $products,
            'templates' => BarcodeLabelTemplate::where('business_id', $businessId)->where('is_active', true)->get(),
            'printers' => BarcodePrinterProfile::where('business_id', $businessId)->where('is_active', true)->get(),
            'initialVariant' => $initialVariant,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'template_id' => 'nullable|integer|exists:grocery_barcode_label_templates,id',
            'printer_profile_id' => 'nullable|integer|exists:grocery_barcode_printer_profiles,id',
            'source_type' => 'nullable|string|max:40',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:grocery_products,id',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.barcode' => 'required|string|max:100',
            'items.*.barcode_format' => 'nullable|string|max:30',
            'items.*.price_source' => 'nullable|string|max:40',
            'items.*.label_price' => 'nullable|numeric|min:0',
            'items.*.label_count' => 'required|integer|min:1|max:5000',
        ]);

        $job = $this->barcodeService->createPrintJob($businessId, (int) $request->user()->id, $validated);

        return redirect()->route('grocery.barcode-labels.index')
            ->with('success', "Print job {$job->job_ref} created ({$job->total_labels} labels).");
    }

    public function designer(Request $request): Response
    {
        $businessId = $this->businessId($request);
        $this->barcodeService->seedDefaultTemplates($businessId, $request->user()?->id);

        $template = null;
        if ($tplId = $request->input('template_id')) {
            $template = BarcodeLabelTemplate::where('business_id', $businessId)->find($tplId);
        }
        if (!$template) {
            $template = BarcodeLabelTemplate::where('business_id', $businessId)->where('is_default', true)->first();
        }

        return Inertia::render('Grocery::BarcodeLabels/Designer', [
            'template' => $template,
            'templates' => BarcodeLabelTemplate::where('business_id', $businessId)->select('id', 'code', 'name', 'width_mm', 'height_mm')->get(),
        ]);
    }

    public function storeTemplate(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'name' => 'required|string|max:150',
            'template_type' => 'nullable|string|max:40',
            'width_mm' => 'required|numeric|min:10|max:300',
            'height_mm' => 'required|numeric|min:10|max:300',
            'barcode_format' => 'nullable|string|max:30',
            'language' => 'nullable|string|max:20',
            'elements_json' => 'nullable|array',
        ]);

        $template = BarcodeLabelTemplate::create([
            ...$validated,
            'business_id' => $businessId,
            'code' => strtoupper(trim($validated['code'])),
            'created_by' => $request->user()?->id,
        ]);

        return response()->json(['template' => $template, 'message' => 'Label template saved.']);
    }

    public function updateTemplate(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $template = BarcodeLabelTemplate::where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'width_mm' => 'required|numeric|min:10|max:300',
            'height_mm' => 'required|numeric|min:10|max:300',
            'elements_json' => 'nullable|array',
        ]);

        $template->update([
            ...$validated,
            'version' => $template->version + 1,
        ]);

        return response()->json(['template' => $template, 'message' => 'Label template updated.']);
    }

    public function storePrinter(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'manufacturer_model' => 'nullable|string|max:120',
            'printer_type' => 'required|in:thermal,a4_sheet,browser',
            'width_mm' => 'required|numeric|min:10|max:300',
            'height_mm' => 'required|numeric|min:10|max:300',
            'dpi' => 'required|integer|min:72|max:1200',
        ]);

        $printer = BarcodePrinterProfile::create([
            ...$validated,
            'business_id' => $businessId,
            'created_by' => $request->user()?->id,
        ]);

        return response()->json(['printer' => $printer, 'message' => 'Printer profile saved.']);
    }

    public function generateBarcode(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate(['variant_id' => 'required|integer']);
        $code = $this->barcodeService->generateInternalBarcode($businessId, (int) $validated['variant_id']);

        return response()->json(['barcode' => $code, 'message' => 'Internal barcode generated.']);
    }

    public function reprint(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $job = BarcodePrintJob::where('business_id', $businessId)->findOrFail($id);
        $updated = $this->barcodeService->reprint($job);

        return response()->json(['job' => $updated, 'message' => 'Reprint recorded.']);
    }

    public function reports(Request $request): Response|StreamedResponse
    {
        $businessId = $this->businessId($request);

        $jobs = BarcodePrintJob::where('business_id', $businessId)
            ->with(['template:id,name', 'printerProfile:id,name'])
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        $kpis = [
            'labels_generated' => (int) BarcodePrintJob::where('business_id', $businessId)->sum('total_labels'),
            'print_requests' => BarcodePrintJob::where('business_id', $businessId)->count(),
            'reprint_requests' => (int) BarcodePrintJob::where('business_id', $businessId)->sum('reprint_count'),
            'active_printers' => BarcodePrinterProfile::where('business_id', $businessId)->where('is_active', true)->count(),
        ];

        if ($request->input('export') === 'csv') {
            return response()->streamDownload(function () use ($jobs) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Job Ref', 'Template', 'Printer', 'Products', 'Labels', 'Reprints', 'Status']);
                foreach ($jobs as $j) {
                    fputcsv($out, [$j->job_ref, $j->template?->name ?? 'Default', $j->printerProfile?->name ?? 'Browser', $j->total_products, $j->total_labels, $j->reprint_count, $j->status]);
                }
                fclose($out);
            }, 'barcode-label-reports-' . now('Asia/Dhaka')->format('Ymd') . '.csv');
        }

        return Inertia::render('Grocery::BarcodeLabels/Reports', [
            'kpis' => $kpis,
            'jobs' => $jobs,
        ]);
    }
}
