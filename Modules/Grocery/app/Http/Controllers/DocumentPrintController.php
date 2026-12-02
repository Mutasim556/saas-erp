<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\PrintAuditLog;
use Modules\Grocery\Models\PrintProfile;
use Modules\Grocery\Models\PrintSetting;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\DocumentPdfService;
use Modules\Grocery\Services\PrintableDocumentResolver;
use Modules\Grocery\Services\PrintSettingsService;

class DocumentPrintController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected PrintSettingsService $settingsService,
        protected PrintableDocumentResolver $resolver,
        protected DocumentPdfService $pdfService,
    ) {}

    public function preview(Request $request, string $documentType, ?int $documentId = null): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $overrides = $request->only(['paper_size', 'language', 'copy_type', 'copy_count', 'shop_id']);
        $doc = $this->resolver->resolve($business, $documentType, $documentId, $request->user(), $overrides);

        return response()->json(['document' => $doc]);
    }

    public function downloadPdf(Request $request, string $documentType, ?int $documentId = null): HttpResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $overrides = $request->only(['paper_size', 'language', 'copy_type', 'copy_count', 'shop_id']);
        $doc = $this->resolver->resolve($business, $documentType, $documentId, $request->user(), $overrides);

        $paperSize = (string) ($overrides['paper_size'] ?? $doc['settings']['paper_size'] ?? 'a4');
        $language = (string) ($overrides['language'] ?? $doc['settings']['language'] ?? 'bilingual');
        $copyType = (string) ($overrides['copy_type'] ?? $doc['settings']['copy_type'] ?? 'customer');

        $pdf = $this->pdfService->generate($doc, $paperSize, $language, $copyType);

        $this->settingsService->recordAudit(
            $business->id,
            null,
            $request->user()?->id,
            $documentType,
            $documentId,
            (string) ($doc['reference'] ?? 'DOC'),
            $documentType === 'test_print' ? 'test_print' : 'pdf_generated',
            $paperSize,
            $language,
            $copyType,
            (int) ($overrides['copy_count'] ?? 1),
        );

        return response($pdf['bytes'], 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $pdf['filename'] . '"',
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
        ]);
    }

    public function recordPrintAudit(Request $request, string $documentType, ?int $documentId = null): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'document_reference' => ['required', 'string', 'max:100'],
            'event_type' => ['required', 'in:print_requested,reprint_requested,test_print'],
            'paper_size' => ['required', 'in:a4,80mm,58mm'],
            'language' => ['required', 'in:en,bn,bilingual'],
            'copy_type' => ['nullable', 'in:customer,office,both'],
            'copy_count' => ['nullable', 'integer', 'min:1', 'max:5'],
        ]);

        $log = $this->settingsService->recordAudit(
            $business->id,
            null,
            $request->user()?->id,
            $documentType,
            $documentId,
            $validated['document_reference'],
            $validated['event_type'],
            $validated['paper_size'],
            $validated['language'],
            $validated['copy_type'] ?? 'customer',
            (int) ($validated['copy_count'] ?? 1),
        );

        return response()->json(['audit_log' => $log], 201);
    }

    public function settings(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $effective = $this->settingsService->resolveEffectiveSettings($business, $shop, $request->user());
        $bizSetting = PrintSetting::query()->where('business_id', $business->id)->whereNull('shop_id')->first();
        $shopSettings = PrintSetting::query()->where('business_id', $business->id)->whereNotNull('shop_id')->get();
        $profiles = PrintProfile::query()->where('business_id', $business->id)->orderByDesc('is_default')->get();
        $auditLogs = PrintAuditLog::query()
            ->where('business_id', $business->id)
            ->with('user:id,name')
            ->orderByDesc('id')
            ->limit(30)
            ->get();

        return Inertia::render('Grocery::Settings/Printing/Index', [
            'effectiveSettings' => $effective,
            'businessSetting' => $bizSetting,
            'shopSettings' => $shopSettings,
            'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name']),
            'profiles' => $profiles,
            'auditLogs' => $auditLogs,
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'shop_id' => ['nullable', 'integer'],
            'business_name_en' => ['nullable', 'string', 'max:255'],
            'business_name_bn' => ['nullable', 'string', 'max:255'],
            'show_logo' => ['boolean'],
            'address_en' => ['nullable', 'string', 'max:500'],
            'address_bn' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'string', 'max:128'],
            'website' => ['nullable', 'string', 'max:191'],
            'tax_registration_no' => ['nullable', 'string', 'max:128'],
            'accent_color' => ['nullable', 'string', 'max:24'],
            'default_paper_size' => ['required', 'in:a4,80mm,58mm'],
            'default_language' => ['required', 'in:en,bn,bilingual'],
            'numeral_style' => ['required', 'in:en,bn'],
            'default_copy_mode' => ['required', 'in:customer,office,both'],
            'default_copy_count' => ['required', 'integer', 'min:1', 'max:5'],
            'auto_open_print_dialog' => ['boolean'],
            'a4_margin_top_mm' => ['nullable', 'numeric', 'min:2', 'max:30'],
            'a4_margin_right_mm' => ['nullable', 'numeric', 'min:2', 'max:30'],
            'a4_margin_bottom_mm' => ['nullable', 'numeric', 'min:2', 'max:30'],
            'a4_margin_left_mm' => ['nullable', 'numeric', 'min:2', 'max:30'],
            'thermal_80_width_mm' => ['nullable', 'numeric', 'min:58', 'max:80'],
            'thermal_80_margin_mm' => ['nullable', 'numeric', 'min:1', 'max:8'],
            'thermal_58_width_mm' => ['nullable', 'numeric', 'min:44', 'max:58'],
            'thermal_58_margin_mm' => ['nullable', 'numeric', 'min:1', 'max:6'],
            'show_product_bangla_name' => ['boolean'],
            'show_sku' => ['boolean'],
            'show_product_barcode' => ['boolean'],
            'show_discount_detail' => ['boolean'],
            'show_customer_account_summary' => ['boolean'],
            'show_signatures' => ['boolean'],
            'show_invoice_barcode' => ['boolean'],
            'show_qr_code' => ['boolean'],
            'header_message' => ['nullable', 'string', 'max:500'],
            'footer_message' => ['nullable', 'string', 'max:500'],
            'thank_you_message' => ['nullable', 'string', 'max:500'],
            'thank_you_message_bn' => ['nullable', 'string', 'max:500'],
            'return_policy_text' => ['nullable', 'string', 'max:1000'],
            'customer_signature_label' => ['nullable', 'string', 'max:100'],
            'authorized_signature_label' => ['nullable', 'string', 'max:100'],
        ]);

        $shopId = ! empty($validated['shop_id']) ? (int) $validated['shop_id'] : null;
        unset($validated['shop_id']);

        $setting = $this->settingsService->saveSetting($business, $shopId, $validated, $request->user());

        return response()->json(['setting' => $setting]);
    }

    public function storeProfile(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'profile_name' => ['required', 'string', 'max:100'],
            'paper_size' => ['required', 'in:a4,80mm,58mm'],
            'printable_width_mm' => ['nullable', 'numeric', 'min:40', 'max:210'],
            'margin_mm' => ['nullable', 'numeric', 'min:1', 'max:25'],
            'font_size_pt' => ['required', 'integer', 'min:7', 'max:14'],
            'default_language' => ['required', 'in:en,bn,bilingual'],
            'show_logo' => ['boolean'],
            'copy_count' => ['required', 'integer', 'min:1', 'max:5'],
            'auto_open_print_dialog' => ['boolean'],
            'is_default' => ['boolean'],
        ]);

        if (! empty($validated['is_default'])) {
            PrintProfile::query()
                ->where('business_id', $business->id)
                ->where('user_id', $request->user()?->id)
                ->update(['is_default' => false]);
        }

        $profile = PrintProfile::query()->create(array_merge($validated, [
            'business_id' => $business->id,
            'user_id' => $request->user()?->id,
        ]));

        return response()->json(['profile' => $profile], 201);
    }

    public function deleteProfile(Request $request, PrintProfile $profile): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $profile->business_id === $business->id, 404);
        $profile->delete();

        return response()->json(['deleted' => true]);
    }
}
