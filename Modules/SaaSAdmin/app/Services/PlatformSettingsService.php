<?php

namespace Modules\SaaSAdmin\Services;

use App\Models\PlatformAdmin;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Nwidart\Modules\Facades\Module;

class PlatformSettingsService
{
    public const CACHE_KEY_PLATFORM = 'saas_admin:platform_settings';

    public function getDefaults(): array
    {
        return [
            'general' => [
                'platform_name' => 'SaaS ERP Platform',
                'platform_name_bn' => 'সাস ইআরপি প্ল্যাটফর্ম',
                'short_name' => 'SaaS ERP',
                'tagline' => 'Multi-Tenant Enterprise Resource Planning Control Plane',
                'description' => 'Centralized SaaS governance, business onboarding, and platform security.',
                'support_email' => 'support@saas-erp.local',
                'support_phone' => '+8801700000000',
                'support_website' => 'https://saas-erp.local',
                'help_center_url' => 'https://help.saas-erp.local',
                'business_address' => 'Dhaka, Bangladesh',
                'default_country' => 'Bangladesh',
                'default_language' => 'en',
                'default_timezone' => 'Asia/Dhaka',
            ],
            'branding' => [
                'display_name' => 'SaaS ERP Platform',
                'login_headline' => 'Platform Control Plane',
                'login_description' => 'Sign in to manage tenant businesses, platform administrators, and security.',
                'footer_branding' => 'Powered by SaaS ERP Platform',
                'primary_logo_path' => null,
                'dark_logo_path' => null,
                'light_logo_path' => null,
                'collapsed_icon_path' => null,
                'favicon_path' => null,
            ],
            'appearance' => [
                'mode' => 'dark',
                'palette' => 'indigo',
                'sidebar_style' => 'gradient',
                'sidebar_palette' => 'indigo',
                'topbar_style' => 'solid',
                'topbar_match_sidebar' => true,
                'topbar_palette' => 'indigo',
                'kpi_appearance' => 'colorful_gradient',
                'density' => 'comfortable',
                'animations_enabled' => true,
                'animation_speed' => 100,
                'card_radius' => 16,
            ],
            'localization' => [
                'default_language' => 'en',
                'personal_language' => 'en',
                'numeral_format' => 'follow_language',
                'month_language' => 'follow_language',
                'weekday_language' => 'follow_language',
            ],
            'date_time' => [
                'display_mode' => 'date_time',
                'date_format' => 'DD-MMM-YYYY',
                'time_format' => '12h',
                'show_seconds' => false,
                'separator' => 'comma',
                'timezone' => 'Asia/Dhaka',
            ],
            'notifications' => [
                'admin_invitations_in_app' => true,
                'admin_invitations_email' => true,
                'security_events_in_app' => true,
                'security_events_email' => true,
                'business_registration_in_app' => true,
                'business_registration_email' => false,
                'lifecycle_changes_in_app' => true,
                'lifecycle_changes_email' => false,
            ],
            'security' => [
                'session_inactivity_timeout_minutes' => 60,
                'max_session_lifetime_minutes' => 480,
                'auth_rate_limit_per_minute' => 5,
                'invitation_expiry_hours' => 48,
                'min_password_length' => 8,
                'require_password_rotation_days' => 90,
            ],
            'onboarding' => [
                'default_lifecycle_status' => 'pending',
                'require_owner_invitation' => true,
                'default_business_language' => 'en',
                'default_country' => 'Bangladesh',
                'default_timezone' => 'Asia/Dhaka',
            ],
            'dashboard' => [
                'default_period' => '14d',
                'default_chart_grouping' => 'daily',
                'compact_layout' => false,
                'show_activity_trend' => true,
                'show_role_distribution' => true,
            ],
        ];
    }

    public function getPlatformSettings(): array
    {
        return Cache::remember(self::CACHE_KEY_PLATFORM, 300, function () {
            $defaults = $this->getDefaults();
            $rows = Schema::hasTable('platform_settings')
                ? DB::table('platform_settings')->pluck('value', 'key')->all()
                : [];

            foreach ($defaults as $section => $sectionDefaults) {
                if (isset($rows["section.{$section}"])) {
                    $decoded = json_decode((string) $rows["section.{$section}"], true);
                    if (is_array($decoded)) {
                        $defaults[$section] = array_merge($sectionDefaults, $decoded);
                    }
                }
            }

            // Backward compatibility with legacy flat keys
            if (isset($rows['platform_name'])) {
                $defaults['general']['platform_name'] = $rows['platform_name'];
            }
            if (isset($rows['support_email'])) {
                $defaults['general']['support_email'] = $rows['support_email'];
            }
            if (isset($rows['default_language'])) {
                $defaults['general']['default_language'] = $rows['default_language'];
                $defaults['localization']['default_language'] = $rows['default_language'];
            }

            return $defaults;
        });
    }

    public function getAdminPreferences(PlatformAdmin $admin): array
    {
        $cacheKey = "saas_admin:admin_prefs:{$admin->id}";

        return Cache::remember($cacheKey, 300, function () use ($admin) {
            if (! Schema::hasTable('platform_admin_preferences')) {
                return [];
            }

            $row = DB::table('platform_admin_preferences')
                ->where('platform_admin_id', $admin->id)
                ->first();

            if (! $row) {
                return [];
            }

            return [
                'appearance' => json_decode($row->appearance ?? '[]', true) ?: [],
                'localization' => json_decode($row->localization ?? '[]', true) ?: [],
                'date_time' => json_decode($row->date_time ?? '[]', true) ?: [],
                'notifications' => json_decode($row->notifications ?? '[]', true) ?: [],
                'dashboard' => json_decode($row->dashboard ?? '[]', true) ?: [],
            ];
        });
    }

    public function getMergedSettings(PlatformAdmin $admin): array
    {
        $platform = $this->getPlatformSettings();
        $personal = $this->getAdminPreferences($admin);

        foreach (['appearance', 'localization', 'date_time', 'notifications', 'dashboard'] as $scope) {
            if (! empty($personal[$scope])) {
                $platform[$scope] = array_merge($platform[$scope], $personal[$scope]);
            }
        }

        // Mandatory security notifications cannot be disabled
        $platform['notifications']['security_events_in_app'] = true;
        $platform['notifications']['security_events_email'] = true;

        return $platform;
    }

    public function updateSection(PlatformAdmin $actor, string $section, array $data, ?string $ipAddress = null): array
    {
        $personalSections = ['appearance', 'dashboard'];

        if (in_array($section, $personalSections, true) && Schema::hasTable('platform_admin_preferences')) {
            $existing = $this->getAdminPreferences($actor);
            $previous = $existing[$section] ?? $this->getDefaults()[$section];

            DB::table('platform_admin_preferences')->updateOrInsert(
                ['platform_admin_id' => $actor->id],
                [
                    $section => json_encode($data),
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );

            Cache::forget("saas_admin:admin_prefs:{$actor->id}");
        } else {
            $current = $this->getPlatformSettings();
            $previous = $current[$section] ?? [];

            DB::table('platform_settings')->updateOrInsert(
                ['key' => "section.{$section}"],
                [
                    'value' => json_encode($data),
                    'updated_by' => $actor->id,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );

            // Keep legacy flat keys synced for backward compatibility
            if ($section === 'general') {
                foreach (['platform_name', 'support_email', 'default_language'] as $legacyKey) {
                    if (array_key_exists($legacyKey, $data)) {
                        DB::table('platform_settings')->updateOrInsert(
                            ['key' => $legacyKey],
                            [
                                'value' => (string) $data[$legacyKey],
                                'updated_by' => $actor->id,
                                'updated_at' => now(),
                                'created_at' => now(),
                            ]
                        );
                    }
                }
            }

            Cache::forget(self::CACHE_KEY_PLATFORM);
        }

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $actor->id,
            'action' => "platform_settings_{$section}_updated",
            'resource_type' => 'PlatformSettings',
            'resource_id' => $section,
            'details' => "Updated {$section} settings",
            'previous_state' => json_encode($previous),
            'new_state' => json_encode($data),
            'result' => 'success',
            'correlation_id' => (string) Str::uuid(),
            'ip_address' => $ipAddress,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->getMergedSettings($actor);
    }

    public function restoreDefaults(PlatformAdmin $actor, string $section, ?string $ipAddress = null): array
    {
        $defaults = $this->getDefaults();
        if (! isset($defaults[$section])) {
            abort(404, 'Unknown settings section.');
        }

        return $this->updateSection($actor, $section, $defaults[$section], $ipAddress);
    }

    public function getSystemInfo(): array
    {
        $dbStatus = 'Available';
        try {
            DB::select('SELECT 1');
        } catch (\Throwable) {
            $dbStatus = 'Unavailable';
        }

        $cacheStatus = 'Available';
        try {
            Cache::put('saas_admin:health_ping', 'ok', 10);
            if (Cache::get('saas_admin:health_ping') !== 'ok') {
                $cacheStatus = 'Degraded';
            }
        } catch (\Throwable) {
            $cacheStatus = 'Unavailable';
        }

        $modules = collect(Module::all())->map(fn ($m) => [
            'name' => $m->getName(),
            'enabled' => $m->isEnabled(),
        ])->values()->all();

        return [
            'laravel_version' => app()->version(),
            'php_version' => PHP_VERSION,
            'database_status' => $dbStatus,
            'cache_status' => $cacheStatus,
            'storage_status' => is_writable(storage_path('app')) ? 'Available' : 'Unavailable',
            'modules' => $modules,
            'checked_at' => now()->toIso8601String(),
        ];
    }
}
