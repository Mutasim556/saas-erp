<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\DateTimePreferenceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DateTimeController extends Controller
{
    public function __construct(
        private readonly DateTimePreferenceService $service,
    ) {
    }

    public function edit(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $timezone = $user->business?->timezone ?? 'Asia/Dhaka';

        return Inertia::render('settings/date-time', [
            'preferences' => $this->service->resolve($businessId, $user->id, $timezone),
            'timezone' => $timezone,
            'canManageBusinessDefault' => true,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'scope' => ['required', Rule::in(['business', 'personal'])],
            'display_mode' => ['required', Rule::in(['date_only', 'date_time'])],
            'date_format' => ['required', Rule::in(array_keys(DateTimePreferenceService::SUPPORTED_DATE_FORMATS))],
            'time_format' => ['required', Rule::in(array_keys(DateTimePreferenceService::SUPPORTED_TIME_FORMATS))],
            'separator' => ['required', Rule::in(array_keys(DateTimePreferenceService::SUPPORTED_SEPARATORS))],
            'language' => ['required', Rule::in(['app', 'en', 'bn'])],
            'numerals' => ['required', Rule::in(['en', 'bn', 'app'])],
            'enforce_business_default' => ['boolean'],
            'use_business_default' => ['boolean'],
        ]);

        $businessId = $this->resolveBusinessId($request);
        $this->service->save($businessId, $request->user()->id, $validated['scope'], $validated);

        return back()->with('status', 'date-time-preferences-updated');
    }

    private function resolveBusinessId(Request $request): int
    {
        if (function_exists('current_business_id') && current_business_id()) {
            return (int) current_business_id();
        }
        $sessionId = $request->session()->get('current_business_id');
        if ($sessionId) {
            return (int) $sessionId;
        }
        $user = $request->user();
        if ($user && method_exists($user, 'businesses')) {
            return (int) ($user->businesses()->value('businesses.id') ?? 0);
        }
        return (int) ($user->business_id ?? 0);
    }
}
