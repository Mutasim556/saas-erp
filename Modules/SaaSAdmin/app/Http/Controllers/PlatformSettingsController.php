<?php

namespace Modules\SaaSAdmin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Modules\SaaSAdmin\Services\PlatformSettingsService;

class PlatformSettingsController extends Controller
{
    public function __construct(
        private readonly PlatformSettingsService $settingsService,
        private readonly PlatformRbacService $rbac
    ) {
    }

    private function actor(): PlatformAdmin
    {
        /** @var PlatformAdmin|null $user */
        $user = Auth::guard('platform')->user();
        if (! $user) {
            abort(401);
        }

        return $user;
    }

    private function authorizePermission(string $permission): PlatformAdmin
    {
        $actor = $this->actor();
        if (! $this->rbac->hasPermission($actor, $permission)) {
            abort(403, "Missing required platform permission: {$permission}");
        }

        return $actor;
    }

    public function index(Request $request, string $section = 'general'): Response
    {
        $actor = $this->authorizePermission('settings.view');
        $settings = $this->settingsService->getMergedSettings($actor);

        $lastChange = DB::table('platform_audit_logs')
            ->where('resource_type', 'PlatformSettings')
            ->orderByDesc('id')
            ->first(['created_at']);

        $auditHistory = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
            ->where('platform_audit_logs.resource_type', 'PlatformSettings')
            ->orderByDesc('platform_audit_logs.id')
            ->limit(50)
            ->get([
                'platform_audit_logs.id',
                'platform_audit_logs.action',
                'platform_audit_logs.resource_id',
                'platform_audit_logs.details',
                'platform_audit_logs.previous_state',
                'platform_audit_logs.new_state',
                'platform_audit_logs.result',
                'platform_audit_logs.created_at',
                'actor.name as actor_name',
            ]);

        return Inertia::render('platform/pages/Settings', [
            'admin' => [
                'id' => $actor->id,
                'name' => $actor->name,
                'email' => $actor->email,
                'role' => $actor->role,
                'permissions' => $this->rbac->getPermissionsForAdmin($actor),
            ],
            'activeSection' => $section,
            'settings' => $settings,
            'summaryCards' => [
                'platform_name' => $settings['general']['platform_name'],
                'default_language' => strtoupper($settings['localization']['default_language']),
                'timezone' => $settings['date_time']['timezone'],
                'last_change' => $lastChange?->created_at ?? null,
            ],
            'mailInfo' => [
                'mailer' => config('mail.default'),
                'from_address' => config('mail.from.address'),
                'from_name' => config('mail.from.name'),
                'environment_managed' => true,
            ],
            'systemInfo' => $this->settingsService->getSystemInfo(),
            'auditHistory' => $auditHistory,
        ]);
    }

    public function update(Request $request, string $section = 'general'): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        $normalizedSection = $section === 'date-time' ? 'date_time' : $section;

        $validated = match ($normalizedSection) {
            'general' => $request->validate([
                'platform_name' => ['required', 'string', 'max:120'],
                'platform_name_bn' => ['nullable', 'string', 'max:120'],
                'short_name' => ['nullable', 'string', 'max:40'],
                'tagline' => ['nullable', 'string', 'max:200'],
                'description' => ['nullable', 'string', 'max:500'],
                'support_email' => ['required', 'email', 'max:160'],
                'support_phone' => ['nullable', 'string', 'max:40'],
                'support_website' => ['nullable', 'string', 'max:200'],
                'help_center_url' => ['nullable', 'string', 'max:200'],
                'business_address' => ['nullable', 'string', 'max:255'],
                'default_country' => ['required', 'string', 'max:80'],
                'default_language' => ['required', Rule::in(['en', 'bn'])],
                'default_timezone' => ['required', 'timezone'],
            ]),
            'branding' => $request->validate([
                'display_name' => ['required', 'string', 'max:120'],
                'login_headline' => ['nullable', 'string', 'max:160'],
                'login_description' => ['nullable', 'string', 'max:300'],
                'footer_branding' => ['nullable', 'string', 'max:160'],
                'primary_logo_path' => ['nullable', 'string', 'max:255'],
                'dark_logo_path' => ['nullable', 'string', 'max:255'],
                'light_logo_path' => ['nullable', 'string', 'max:255'],
                'collapsed_icon_path' => ['nullable', 'string', 'max:255'],
                'favicon_path' => ['nullable', 'string', 'max:255'],
            ]),
            'appearance' => $request->validate([
                'mode' => ['required', Rule::in(['light', 'dark', 'system'])],
                'palette' => ['required', Rule::in(['emerald', 'indigo', 'ocean', 'violet', 'teal', 'rose', 'midnight'])],
                'sidebar_style' => ['required', Rule::in(['solid', 'gradient'])],
                'sidebar_palette' => ['required', Rule::in(['emerald', 'indigo', 'ocean', 'violet', 'teal', 'rose', 'midnight'])],
                'topbar_style' => ['required', Rule::in(['solid', 'gradient'])],
                'topbar_match_sidebar' => ['required', 'boolean'],
                'topbar_palette' => ['required', Rule::in(['emerald', 'indigo', 'ocean', 'violet', 'teal', 'rose', 'midnight'])],
                'kpi_appearance' => ['required', Rule::in(['colorful_gradient', 'dark_gradient', 'clean_accent'])],
                'density' => ['required', Rule::in(['compact', 'comfortable', 'spacious'])],
                'animations_enabled' => ['required', 'boolean'],
                'animation_speed' => ['required', 'integer', 'min:50', 'max:200'],
                'card_radius' => ['required', 'integer', 'min:8', 'max:24'],
            ]),
            'localization' => $request->validate([
                'default_language' => ['required', Rule::in(['en', 'bn'])],
                'personal_language' => ['required', Rule::in(['en', 'bn'])],
                'numeral_format' => ['required', Rule::in(['en', 'bn', 'follow_language'])],
                'month_language' => ['required', Rule::in(['en', 'bn', 'follow_language'])],
                'weekday_language' => ['required', Rule::in(['en', 'bn', 'follow_language'])],
            ]),
            'date_time' => $request->validate([
                'display_mode' => ['required', Rule::in(['date_only', 'date_time'])],
                'date_format' => ['required', Rule::in([
                    'DD-MMM-YYYY', 'DD MMM YYYY', 'DD, MMM YYYY', 'DD/MM/YYYY',
                    'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MM-YYYY', 'D MMMM YYYY',
                ])],
                'time_format' => ['required', Rule::in(['12h', '24h'])],
                'show_seconds' => ['required', 'boolean'],
                'separator' => ['required', Rule::in(['space', 'comma', 'pipe'])],
                'timezone' => ['required', 'timezone'],
            ]),
            'notifications' => $request->validate([
                'admin_invitations_in_app' => ['required', 'boolean'],
                'admin_invitations_email' => ['required', 'boolean'],
                'business_registration_in_app' => ['required', 'boolean'],
                'business_registration_email' => ['required', 'boolean'],
                'lifecycle_changes_in_app' => ['required', 'boolean'],
                'lifecycle_changes_email' => ['required', 'boolean'],
            ]) + ['security_events_in_app' => true, 'security_events_email' => true],
            'security' => $request->validate([
                'session_inactivity_timeout_minutes' => ['required', 'integer', 'min:10', 'max:1440'],
                'max_session_lifetime_minutes' => ['required', 'integer', 'min:30', 'max:10080'],
                'auth_rate_limit_per_minute' => ['required', 'integer', 'min:3', 'max:30'],
                'invitation_expiry_hours' => ['required', 'integer', 'min:1', 'max:168'],
                'min_password_length' => ['required', 'integer', 'min:8', 'max:32'],
                'require_password_rotation_days' => ['required', 'integer', 'min:0', 'max:365'],
            ]),
            'onboarding' => $request->validate([
                'default_lifecycle_status' => ['required', Rule::in(['pending', 'active'])],
                'require_owner_invitation' => ['required', 'boolean'],
                'default_business_language' => ['required', Rule::in(['en', 'bn'])],
                'default_country' => ['required', 'string', 'max:80'],
                'default_timezone' => ['required', 'timezone'],
            ]),
            'dashboard' => $request->validate([
                'default_period' => ['required', Rule::in(['14d', '30d', '90d'])],
                'default_chart_grouping' => ['required', Rule::in(['daily', 'weekly', 'monthly'])],
                'compact_layout' => ['required', 'boolean'],
                'show_activity_trend' => ['required', 'boolean'],
                'show_role_distribution' => ['required', 'boolean'],
            ]),
            default => abort(404, 'Unsupported settings section.'),
        };

        $this->settingsService->updateSection($actor, $normalizedSection, $validated, $request->ip());

        return back()->with('status', 'platform-settings-updated');
    }

    public function restoreDefaults(Request $request, string $section): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        $normalizedSection = $section === 'date-time' ? 'date_time' : $section;
        $this->settingsService->restoreDefaults($actor, $normalizedSection, $request->ip());

        return back()->with('status', 'platform-settings-restored');
    }

    public function sendTestEmail(Request $request): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        $validated = $request->validate([
            'recipient' => ['required', 'email', 'max:160'],
        ]);

        $key = 'platform-test-email:' . $actor->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return back()->withErrors(['recipient' => 'Too many test emails sent. Please wait a minute.']);
        }
        RateLimiter::hit($key, 60);

        try {
            Mail::raw(
                "SaaS ERP Platform Settings Center test email sent by {$actor->name} ({$actor->email}).",
                function ($message) use ($validated) {
                    $message->to($validated['recipient'])
                        ->subject('SaaS ERP Platform — Test Email');
                }
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['recipient' => 'Mail transport failed: ' . $e->getMessage()]);
        }

        return back()->with('status', 'test-email-sent');
    }
}
