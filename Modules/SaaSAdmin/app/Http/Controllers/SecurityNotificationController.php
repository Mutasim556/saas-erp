<?php

namespace Modules\SaaSAdmin\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Jobs\SendSecurityAlertEmailJob;
use Modules\SaaSAdmin\Services\Security\SecurityNotificationRuleService;

class SecurityNotificationController extends Controller
{
    public function index(): Response
    {
        app(SecurityNotificationRuleService::class)->ensureDefaults();

        $adminId = Auth::guard('platform')->id();
        $totalAlerts = Schema::hasTable('platform_security_notifications') ? DB::table('platform_security_notifications')->count() : 0;
        $unreadAlerts = Schema::hasTable('platform_security_notifications')
            ? DB::table('platform_security_notifications')->where('recipient_admin_id', $adminId)->whereNull('read_at')->count()
            : 0;
        $smtpAccepted = Schema::hasTable('platform_security_notification_deliveries')
            ? DB::table('platform_security_notification_deliveries')->where('status', 'smtp_accepted')->count()
            : 0;
        $pendingDeliveries = Schema::hasTable('platform_security_notification_deliveries')
            ? DB::table('platform_security_notification_deliveries')->whereIn('status', ['pending', 'queued', 'processing', 'retry_scheduled'])->count()
            : 0;
        $failedDeliveries = Schema::hasTable('platform_security_notification_deliveries')
            ? DB::table('platform_security_notification_deliveries')->where('status', 'failed')->count()
            : 0;
        $criticalIncidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->where('severity', 'critical')->count()
            : 0;

        $recentNotifications = Schema::hasTable('platform_security_notifications')
            ? DB::table('platform_security_notifications')->orderByDesc('id')->limit(10)->get()
            : collect();

        $recentDeliveries = Schema::hasTable('platform_security_notification_deliveries')
            ? DB::table('platform_security_notification_deliveries')->orderByDesc('id')->limit(10)->get()
            : collect();

        $rules = Schema::hasTable('platform_security_notification_rules')
            ? DB::table('platform_security_notification_rules')->orderByDesc('id')->get()
            : collect();

        $recipients = Schema::hasTable('platform_security_notification_recipients')
            ? DB::table('platform_security_notification_recipients')->orderByDesc('id')->get()
            : collect();

        $provider = Schema::hasTable('platform_security_email_providers')
            ? DB::table('platform_security_email_providers')->first()
            : null;
        if ($provider) {
            unset($provider->password_encrypted);
        }

        $templates = Schema::hasTable('platform_security_email_templates')
            ? DB::table('platform_security_email_templates')->orderBy('id')->get()
            : collect();

        $settings = Schema::hasTable('platform_security_notification_settings')
            ? DB::table('platform_security_notification_settings')->pluck('value', 'key')->map(fn ($v) => json_decode((string) $v, true))
            : collect();

        return Inertia::render('platform/pages/Security/Notifications', [
            'admin' => Auth::guard('platform')->user(),
            'kpis' => [
                'total_alerts' => $totalAlerts,
                'unread_alerts' => $unreadAlerts,
                'smtp_accepted' => $smtpAccepted,
                'pending_deliveries' => $pendingDeliveries,
                'failed_deliveries' => $failedDeliveries,
                'critical_incidents' => $criticalIncidents,
            ],
            'recentNotifications' => $recentNotifications,
            'recentDeliveries' => $recentDeliveries,
            'rules' => $rules,
            'recipients' => $recipients,
            'provider' => $provider,
            'templates' => $templates,
            'settings' => $settings,
        ]);
    }

    public function feed(Request $request): JsonResponse
    {
        $adminId = Auth::guard('platform')->id();
        if (! $adminId || ! Schema::hasTable('platform_security_notifications')) {
            return response()->json(['unread_count' => 0, 'notifications' => []]);
        }

        $unreadCount = DB::table('platform_security_notifications')
            ->where('recipient_admin_id', $adminId)
            ->whereNull('read_at')
            ->count();

        $notifications = DB::table('platform_security_notifications')
            ->where('recipient_admin_id', $adminId)
            ->orderByDesc('id')
            ->limit(15)
            ->get();

        return response()->json([
            'unread_count' => $unreadCount,
            'notifications' => $notifications,
        ]);
    }

    public function markRead(int $id): RedirectResponse|JsonResponse
    {
        $adminId = Auth::guard('platform')->id();
        DB::table('platform_security_notifications')
            ->where('id', $id)
            ->where('recipient_admin_id', $adminId)
            ->update(['read_at' => now(), 'updated_at' => now()]);

        return request()->expectsJson() ? response()->json(['ok' => true]) : back();
    }

    public function markAllRead(): RedirectResponse|JsonResponse
    {
        $adminId = Auth::guard('platform')->id();
        DB::table('platform_security_notifications')
            ->where('recipient_admin_id', $adminId)
            ->whereNull('read_at')
            ->update(['read_at' => now(), 'updated_at' => now()]);

        return request()->expectsJson() ? response()->json(['ok' => true]) : back();
    }

    public function storeRule(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'description' => 'nullable|string|max:500',
            'event_category' => 'required|string|max:80',
            'min_severity' => 'required|string|in:informational,low,medium,high,critical',
            'outcome' => 'required|string|max:40',
            'actor_type' => 'required|string|max:40',
            'min_attempt_count' => 'required|integer|min:1|max:10000',
            'recipient_group' => 'required|string|max:80',
            'cooldown_minutes' => 'required|integer|min:1|max:1440',
            'escalation_threshold' => 'required|integer|min:1|max:10000',
        ]);

        DB::table('platform_security_notification_rules')->insert(array_merge($data, [
            'channels' => json_encode($request->input('channels', ['admin_panel', 'realtime_toast', 'email'])),
            'attachment_mode' => $request->input('attachment_mode', 'link_only'),
            'is_enabled' => true,
            'version' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]));

        return back()->with('success', 'Notification rule created.');
    }

    public function toggleRule(int $id): RedirectResponse
    {
        $rule = DB::table('platform_security_notification_rules')->where('id', $id)->first();
        if ($rule) {
            DB::table('platform_security_notification_rules')->where('id', $id)->update([
                'is_enabled' => ! $rule->is_enabled,
                'updated_at' => now(),
            ]);
        }

        return back();
    }

    public function storeRecipient(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'group_name' => 'required|string|max:80',
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190',
            'min_severity' => 'required|string|in:informational,low,medium,high,critical',
        ]);

        DB::table('platform_security_notification_recipients')->updateOrInsert(
            ['group_name' => $data['group_name'], 'email' => $data['email']],
            array_merge($data, [
                'is_verified' => true,
                'verified_at' => now(),
                'is_enabled' => true,
                'channels' => json_encode(['email']),
                'updated_at' => now(),
                'created_at' => now(),
            ])
        );

        return back()->with('success', 'Recipient saved and verified.');
    }

    public function saveProvider(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'display_name' => 'required|string|max:120',
            'host' => 'required|string|max:190',
            'port' => 'required|integer|min:1|max:65535',
            'encryption' => 'nullable|string|in:tls,ssl,none',
            'username' => 'nullable|string|max:190',
            'password' => 'nullable|string|max:190',
            'from_name' => 'required|string|max:120',
            'from_email' => 'required|email|max:190',
            'reply_to' => 'nullable|email|max:190',
            'timeout_seconds' => 'required|integer|min:2|max:60',
        ]);

        $payload = [
            'display_name' => $data['display_name'],
            'driver' => 'smtp',
            'host' => $data['host'],
            'port' => $data['port'],
            'encryption' => $data['encryption'] === 'none' ? null : $data['encryption'],
            'username' => $data['username'],
            'from_name' => $data['from_name'],
            'from_email' => $data['from_email'],
            'reply_to' => $data['reply_to'],
            'timeout_seconds' => $data['timeout_seconds'],
            'is_enabled' => true,
            'updated_at' => now(),
        ];

        if (! empty($data['password'])) {
            $payload['password_encrypted'] = Crypt::encryptString($data['password']);
        }

        $existing = DB::table('platform_security_email_providers')->first();
        if ($existing) {
            DB::table('platform_security_email_providers')->where('id', $existing->id)->update($payload);
        } else {
            $payload['created_at'] = now();
            DB::table('platform_security_email_providers')->insert($payload);
        }

        return back()->with('success', 'Email provider configuration saved.');
    }

    public function sendTestEmail(Request $request): RedirectResponse
    {
        $request->validate(['email' => 'required|email|max:190']);

        try {
            Mail::raw('This is a SEC006 Security Notification test email from SaaS ERP.', function ($message) use ($request) {
                $message->to($request->input('email'))->subject('[TEST] SaaS ERP Security Notification');
            });

            return back()->with('success', 'Test email accepted by configured mail transport.');
        } catch (\Throwable $e) {
            return back()->with('error', 'Test email failed: ' . $e->getMessage());
        }
    }

    public function retryDelivery(int $id): RedirectResponse
    {
        $delivery = DB::table('platform_security_notification_deliveries')->where('id', $id)->first();
        if ($delivery && $delivery->status === 'failed') {
            DB::table('platform_security_notification_deliveries')->where('id', $id)->update([
                'status' => 'queued',
                'updated_at' => now(),
            ]);
            SendSecurityAlertEmailJob::dispatch($id);
        }

        return back();
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $key = $request->input('key', 'general');
        $value = $request->input('value', []);

        DB::table('platform_security_notification_settings')->updateOrInsert(
            ['key' => $key],
            [
                'value' => json_encode($value),
                'updated_by' => Auth::guard('platform')->id(),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return back()->with('success', 'Notification settings saved.');
    }
}
