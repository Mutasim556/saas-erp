<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Services\SettingsRegistryService;

class SettingsCenterController extends Controller
{
    public function __construct(
        private readonly SettingsRegistryService $settingsService,
        private readonly BusinessContextService $businessContext,
    ) {}

    public function index(Request $request): Response
    {
        $business = $this->businessContext->resolve($request);
        $data = $this->settingsService->getDashboardData($business->id);

        return Inertia::render('Grocery::Settings/Overview', $data);
    }

    public function show(Request $request, string $category): Response|RedirectResponse
    {
        if ($category === 'localization') {
            return redirect()->route('localization');
        }

        if ($category === 'system') {
            return $this->system($request);
        }

        if (! array_key_exists($category, SettingsRegistryService::CATEGORIES)) {
            abort(404);
        }

        $business = $this->businessContext->resolve($request);
        $scopeType = $request->query('scope_type', 'business');
        $scopeId = $request->query('scope_id') ? (int) $request->query('scope_id') : null;

        $items = $this->settingsService->getCategorySettings($business->id, $category, $scopeType, $scopeId);

        return Inertia::render('Grocery::Settings/Category', [
            'category' => array_merge(
                ['slug' => $category],
                SettingsRegistryService::CATEGORIES[$category],
            ),
            'categories' => array_map(
                fn ($slug, $meta) => array_merge(['slug' => $slug], $meta),
                array_keys(SettingsRegistryService::CATEGORIES),
                array_values(SettingsRegistryService::CATEGORIES),
            ),
            'items' => $items,
            'scopeType' => $scopeType,
            'scopeId' => $scopeId,
        ]);
    }

    public function update(Request $request, string $category): RedirectResponse
    {
        if (! array_key_exists($category, SettingsRegistryService::CATEGORIES)) {
            abort(404);
        }

        $business = $this->businessContext->resolve($request);
        $registry = array_filter($this->settingsService->registry(), fn ($def) => $def['category'] === $category);

        $rules = [];
        foreach ($registry as $key => $def) {
            $rules['values.' . str_replace('.', '_', $key)] = $def['rules'];
        }

        $rawValues = $request->input('values', []);
        $mappedForValidation = [];
        foreach ($rawValues as $k => $v) {
            $mappedForValidation[str_replace('.', '_', $k)] = $v;
        }

        Validator::make(['values' => $mappedForValidation], $rules)->validate();

        $scopeType = $request->input('scope_type', 'business');
        $scopeId = $request->input('scope_id') ? (int) $request->input('scope_id') : null;
        $versions = $request->input('versions');

        $this->settingsService->saveCategory(
            $business->id,
            $category,
            $rawValues,
            $request->user(),
            $scopeType,
            $scopeId,
            is_array($versions) ? $versions : null,
        );

        return back()->with('status', 'settings-updated');
    }

    public function restoreDefaults(Request $request, string $category): RedirectResponse
    {
        if (! array_key_exists($category, SettingsRegistryService::CATEGORIES)) {
            abort(404);
        }

        $business = $this->businessContext->resolve($request);
        $scopeType = $request->input('scope_type', 'business');
        $scopeId = $request->input('scope_id') ? (int) $request->input('scope_id') : null;

        $this->settingsService->restoreCategoryDefaults(
            $business->id,
            $category,
            $request->user(),
            $scopeType,
            $scopeId,
        );

        return back()->with('status', 'settings-restored');
    }

    public function system(Request $request): Response
    {
        $business = $this->businessContext->resolve($request);

        return Inertia::render('Grocery::Settings/System', [
            'systemInfo' => [
                'app_name' => config('app.name'),
                'laravel_version' => App::version(),
                'php_version' => PHP_VERSION,
                'timezone' => $business->timezone ?? config('app.timezone', 'Asia/Dhaka'),
                'supported_languages' => ['English (en)', 'বাংলা (bn)'],
                'enabled_modules' => ['Core', 'Business', 'Grocery'],
                'business_name' => $business->name,
                'currency' => 'BDT (৳)',
            ],
        ]);
    }
}
