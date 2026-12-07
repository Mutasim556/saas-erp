<?php

use App\Http\Middleware\EnsurePlatformAdmin;
use Illuminate\Support\Facades\Route;
use Modules\SaaSAdmin\Http\Controllers\Packages\PlatformPackageController;
use Modules\SaaSAdmin\Http\Controllers\PlatformActivityController;
use Modules\SaaSAdmin\Http\Controllers\PlatformAdministratorController;
use Modules\SaaSAdmin\Http\Controllers\PlatformSettingsController;
use Modules\SaaSAdmin\Http\Controllers\Security\GeoIpProviderController;
use Modules\SaaSAdmin\Http\Controllers\Security\GeoSecurityController;
use Modules\SaaSAdmin\Http\Controllers\Security\SecurityCenterController;
use Modules\SaaSAdmin\Http\Controllers\Security\SecurityEvidenceController;
use Modules\SaaSAdmin\Http\Controllers\Security\SecurityOperationsController;
use Modules\SaaSAdmin\Http\Controllers\SecurityNotificationController;

Route::prefix('admin')
    ->name('platform.')
    ->middleware(['web', EnsurePlatformAdmin::class])
    ->group(function () {
        Route::prefix('administrators')->name('administrators')->group(function () {
            Route::get('/', [PlatformAdministratorController::class, 'index']);
            Route::post('/', [PlatformAdministratorController::class, 'store'])->name('.store');
            Route::get('/export', [PlatformAdministratorController::class, 'export'])->name('.export');
            Route::post('/roles', [PlatformAdministratorController::class, 'storeRole'])->name('.roles.store');
            Route::post('/access-review/evaluate', [PlatformAdministratorController::class, 'evaluateAccess'])->name('.access-review.evaluate');
            Route::post('/sessions/{sessionId}/revoke', [PlatformAdministratorController::class, 'revokeSession'])
                ->whereNumber('sessionId')
                ->name('.sessions.revoke');
            Route::post('/invitations/{invitationId}/resend', [PlatformAdministratorController::class, 'resendInvitation'])
                ->whereNumber('invitationId')
                ->name('.invitations.resend');
            Route::post('/invitations/{invitationId}/cancel', [PlatformAdministratorController::class, 'cancelInvitation'])
                ->whereNumber('invitationId')
                ->name('.invitations.cancel');

            Route::get('/{administrator}', [PlatformAdministratorController::class, 'show'])
                ->whereNumber('administrator')
                ->name('.show');
            Route::put('/{administrator}', [PlatformAdministratorController::class, 'update'])
                ->whereNumber('administrator')
                ->name('.update');
            Route::post('/{administrator}/role', [PlatformAdministratorController::class, 'changeRole'])
                ->whereNumber('administrator')
                ->name('.role');
            Route::post('/{administrator}/suspend', [PlatformAdministratorController::class, 'suspend'])
                ->whereNumber('administrator')
                ->name('.suspend');
            Route::post('/{administrator}/reactivate', [PlatformAdministratorController::class, 'reactivate'])
                ->whereNumber('administrator')
                ->name('.reactivate');
            Route::post('/{administrator}/password-reset', [PlatformAdministratorController::class, 'sendPasswordReset'])
                ->whereNumber('administrator')
                ->name('.password-reset');
            Route::post('/{id}/toggle', [PlatformAdministratorController::class, 'toggle'])
                ->whereNumber('id')
                ->name('.toggle');
        });

        Route::prefix('settings')->name('settings')->group(function () {
            Route::get('/', [PlatformSettingsController::class, 'index']);
            Route::put('/', [PlatformSettingsController::class, 'update'])->name('.update');
            Route::post('/email/test', [PlatformSettingsController::class, 'sendTestEmail'])->name('.email.test');
            Route::get('/{section}', [PlatformSettingsController::class, 'index'])
                ->whereIn('section', [
                    'general', 'branding', 'appearance', 'localization', 'date-time',
                    'notifications', 'email', 'security', 'onboarding', 'dashboard',
                    'system', 'audit-history',
                ])
                ->name('.section');
            Route::put('/{section}', [PlatformSettingsController::class, 'update'])->name('.section.update');
            Route::post('/{section}/restore', [PlatformSettingsController::class, 'restoreDefaults'])->name('.section.restore');
        });

        Route::prefix('activity')->name('activity')->group(function () {
            Route::get('/', [PlatformActivityController::class, 'index']);
            Route::get('/export', [PlatformActivityController::class, 'export'])->name('.export');
            Route::get('/{event}', [PlatformActivityController::class, 'show'])
                ->whereNumber('event')
                ->name('.show');
        });

        Route::prefix('packages')->name('packages')->group(function () {
            Route::get('/', [PlatformPackageController::class, 'index']);
            Route::get('/create', [PlatformPackageController::class, 'create'])->name('.create');
            Route::post('/', [PlatformPackageController::class, 'store'])->name('.store');
            Route::get('/compare', [PlatformPackageController::class, 'compare'])->name('.compare');
            Route::get('/features', [PlatformPackageController::class, 'features'])->name('.features');
            Route::get('/pricing', [PlatformPackageController::class, 'pricing'])->name('.pricing');
            Route::get('/history', [PlatformPackageController::class, 'history'])->name('.history');
            Route::get('/settings', [PlatformPackageController::class, 'settings'])->name('.settings');

            Route::get('/{package}', [PlatformPackageController::class, 'show'])->whereNumber('package')->name('.show');
            Route::get('/{package}/edit', [PlatformPackageController::class, 'edit'])->whereNumber('package')->name('.edit');
            Route::put('/{package}', [PlatformPackageController::class, 'update'])->whereNumber('package')->name('.update');
            Route::post('/{package}/publish', [PlatformPackageController::class, 'publish'])->whereNumber('package')->name('.publish');
            Route::post('/{package}/duplicate', [PlatformPackageController::class, 'duplicate'])->whereNumber('package')->name('.duplicate');
            Route::post('/{package}/archive', [PlatformPackageController::class, 'archive'])->whereNumber('package')->name('.archive');
            Route::post('/{package}/restore', [PlatformPackageController::class, 'restore'])->whereNumber('package')->name('.restore');
        });

        Route::prefix('security')->name('security')->group(function () {
            Route::get('/', [SecurityCenterController::class, 'overview'])->name('.overview');
            Route::get('/live-monitoring', [SecurityOperationsController::class, 'liveMonitoring'])->name('.live-monitoring');
            Route::get('/live-monitoring/feed', [SecurityOperationsController::class, 'liveFeed'])->name('.live-monitoring.feed');
            Route::get('/threat-map', [SecurityOperationsController::class, 'threatMap'])->name('.threat-map');
            Route::get('/incidents', [SecurityOperationsController::class, 'incidents'])->name('.incidents');
            Route::post('/incidents/{id}/status', [SecurityOperationsController::class, 'updateIncidentStatus'])->whereNumber('id')->name('.incidents.status');
            Route::get('/restricted-activity', [SecurityOperationsController::class, 'restrictedActivity'])->name('.restricted-activity');
            Route::get('/sensitive-file-attempts', [SecurityOperationsController::class, 'sensitiveFileAttempts'])->name('.sensitive-file-attempts');
            Route::get('/user-investigations', [SecurityOperationsController::class, 'userInvestigations'])->name('.user-investigations');
            Route::get('/network-intelligence', [SecurityOperationsController::class, 'networkIntelligence'])->name('.network-intelligence');
            Route::get('/analytics', [SecurityOperationsController::class, 'analytics'])->name('.analytics');
            Route::get('/reports', [SecurityOperationsController::class, 'reports'])->name('.reports');
            Route::get('/reports/export', [SecurityOperationsController::class, 'exportCsv'])->name('.reports.export');
            Route::get('/health', [SecurityOperationsController::class, 'health'])->name('.health');
            Route::post('/health/run', [SecurityOperationsController::class, 'runHealthCheck'])->name('.health.run');
            Route::get('/settings', [SecurityOperationsController::class, 'settings'])->name('.settings');
            Route::get('/vulnerabilities', [SecurityCenterController::class, 'vulnerabilities'])->name('.vulnerabilities');
            Route::get('/settings/logging', [SecurityCenterController::class, 'loggingSettings'])->name('.settings.logging');
            Route::post('/settings/retention/cleanup', [SecurityCenterController::class, 'runCleanup'])->name('.settings.cleanup');

            Route::prefix('evidence')->name('.evidence')->group(function () {
                Route::get('/', [SecurityEvidenceController::class, 'index']);
                Route::post('/generate-latest', [SecurityEvidenceController::class, 'generateLatest'])->name('.generate-latest');
                Route::post('/{evidence}/verify', [SecurityEvidenceController::class, 'verify'])->whereNumber('evidence')->name('.verify');
                Route::get('/{evidence}/preview/{format}', [SecurityEvidenceController::class, 'preview'])->whereNumber('evidence')->name('.preview');
                Route::get('/{evidence}/download/{format}', [SecurityEvidenceController::class, 'download'])->whereNumber('evidence')->name('.download');
            });

            Route::prefix('notifications')->name('.notifications')->group(function () {
                Route::get('/', [SecurityNotificationController::class, 'index']);
                Route::get('/feed', [SecurityNotificationController::class, 'feed'])->name('.feed');
                Route::post('/{id}/read', [SecurityNotificationController::class, 'markRead'])->whereNumber('id')->name('.read');
                Route::post('/read-all', [SecurityNotificationController::class, 'markAllRead'])->name('.read-all');
                Route::post('/rules', [SecurityNotificationController::class, 'storeRule'])->name('.rules.store');
                Route::post('/rules/{id}/toggle', [SecurityNotificationController::class, 'toggleRule'])->whereNumber('id')->name('.rules.toggle');
                Route::post('/recipients', [SecurityNotificationController::class, 'storeRecipient'])->name('.recipients.store');
                Route::post('/email-provider', [SecurityNotificationController::class, 'saveProvider'])->name('.provider.save');
                Route::post('/test-email', [SecurityNotificationController::class, 'sendTestEmail'])->name('.test-email');
                Route::post('/deliveries/{id}/retry', [SecurityNotificationController::class, 'retryDelivery'])->whereNumber('id')->name('.deliveries.retry');
                Route::post('/settings', [SecurityNotificationController::class, 'saveSettings'])->name('.settings.save');
            });
        });

        Route::prefix('security/geo-restrictions')->name('security.geo')->group(function () {
            Route::get('/', [GeoSecurityController::class, 'index']);
            Route::get('/provider', [GeoIpProviderController::class, 'index'])->name('.provider');
            Route::post('/provider/credentials', [GeoIpProviderController::class, 'saveCredentials'])->name('.provider.credentials');
            Route::post('/provider/upload', [GeoIpProviderController::class, 'uploadDatabase'])->name('.provider.upload');
            Route::post('/provider/lookup', [GeoIpProviderController::class, 'lookup'])->name('.provider.lookup');
            Route::post('/policies', [GeoSecurityController::class, 'storePolicy'])->name('.policies.store');
            Route::post('/policies/{policy}/activate', [GeoSecurityController::class, 'activatePolicy'])->whereNumber('policy')->name('.policies.activate');
            Route::post('/policies/{policy}/disable', [GeoSecurityController::class, 'disablePolicy'])->whereNumber('policy')->name('.policies.disable');
            Route::post('/policies/{policy}/monitor-only', [GeoSecurityController::class, 'monitorOnlyPolicy'])->whereNumber('policy')->name('.policies.monitor-only');
            Route::post('/policies/{policy}/archive', [GeoSecurityController::class, 'archivePolicy'])->whereNumber('policy')->name('.policies.archive');
            Route::post('/simulate', [GeoSecurityController::class, 'simulate'])->name('.simulate');
        });
    });
