<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\LocalizationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LocalizationController extends Controller
{
    public function __construct(
        private readonly LocalizationService $localizationService,
    ) {}

    public function edit(Request $request): Response
    {
        $user = $request->user();
        $businessId = $user?->current_business_id ?? null;

        return Inertia::render('settings/localization', [
            'preferences' => $this->localizationService->resolvePreferences($user, $businessId),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'locale' => ['required', 'string', Rule::in(LocalizationService::SUPPORTED_LOCALES)],
            'numeral_style' => ['required', 'string', Rule::in(LocalizationService::NUMERAL_STYLES)],
            'number_grouping' => ['required', 'string', Rule::in(LocalizationService::NUMBER_GROUPINGS)],
            'currency_display' => ['required', 'string', Rule::in(LocalizationService::CURRENCY_DISPLAYS)],
            'document_language' => ['required', 'string', Rule::in(LocalizationService::DOCUMENT_LANGUAGES)],
        ]);

        $user = $request->user();
        $businessId = $user?->current_business_id ?? null;

        $this->localizationService->savePreferences($user, $businessId, $validated);

        return back()->with('status', 'localization-preferences-updated');
    }

    public function switchLocale(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'locale' => ['required', 'string', Rule::in(LocalizationService::SUPPORTED_LOCALES)],
        ]);

        $user = $request->user();
        $businessId = $user?->current_business_id ?? null;

        if ($user) {
            $current = $this->localizationService->resolvePreferences($user, $businessId);
            $current['locale'] = $validated['locale'];
            $this->localizationService->savePreferences($user, $businessId, $current);
        } else {
            session(['app_locale' => $validated['locale']]);
        }

        return back();
    }
}
