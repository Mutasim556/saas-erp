<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AppearanceController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'color_theme' => ['required', Rule::in(['emerald', 'indigo', 'ocean', 'violet', 'teal'])],
            'appearance_mode' => ['required', Rule::in(['light', 'dark', 'system'])],
            'topbar_theme' => [
                'sometimes',
                'required',
                Rule::in(['white', 'midnight', 'emerald', 'royal-blue', 'purple', 'rose', 'amber', 'teal', 'soft-blue', 'soft-mint']),
            ],
            'topbar_style' => ['sometimes', 'required', Rule::in(['solid', 'gradient'])],
            'topbar_color_mode' => ['sometimes', 'required', Rule::in(['match_sidebar', 'independent'])],
        ]);

        $request->user()->update($validated);

        return back()->with('success', 'Appearance preferences saved.');
    }
}
