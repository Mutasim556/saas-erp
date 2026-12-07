<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class GeoIpProviderController extends Controller
{
    private function geoipDir(): string
    {
        $dir = storage_path('app/private/geoip');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        return $dir;
    }

    private function databaseStatus(): array
    {
        $dir = $this->geoipDir();
        $editions = [
            'Country' => 'Required for country-level access policies',
            'City' => 'Optional — provides region, city, and estimated coordinates',
            'ASN' => 'Optional — provides ASN and network organization',
        ];

        $result = [];
        foreach ($editions as $edition => $purpose) {
            $path = $dir . DIRECTORY_SEPARATOR . "GeoLite2-{$edition}.mmdb";
            $exists = file_exists($path) && is_readable($path);
            $result[] = [
                'edition' => "GeoLite2-{$edition}",
                'key' => strtolower($edition),
                'purpose' => $purpose,
                'installed' => $exists,
                'status' => $exists ? 'Ready' : 'Setup Required',
                'size_bytes' => $exists ? filesize($path) : 0,
                'updated_at' => $exists ? date('Y-m-d H:i:s', filemtime($path)) : null,
            ];
        }

        return $result;
    }

    public function index(): Response
    {
        $databases = $this->databaseStatus();
        $installedCount = count(array_filter($databases, fn ($d) => $d['installed']));
        $countryReady = collect($databases)->firstWhere('key', 'country')['installed'] ?? false;

        $creds = Schema::hasTable('platform_security_notification_settings')
            ? DB::table('platform_security_notification_settings')->where('key', 'maxmind_geoip')->first()
            : null;
        $credsData = $creds ? (json_decode((string) $creds->value, true) ?: []) : [];

        $policies = Schema::hasTable('platform_geo_policies')
            ? DB::table('platform_geo_policies')->orderByDesc('id')->limit(20)->get()
            : collect();

        return Inertia::render('platform/pages/Security/GeoIpProvider', [
            'admin' => Auth::guard('platform')->user(),
            'kpis' => [
                'installed_databases' => $installedCount,
                'required_ready' => $countryReady ? 'Ready' : 'Setup Required',
                'provider_configured' => ! empty($credsData['account_id']) ? 'Configured' : 'Setup Required',
                'latest_update' => collect($databases)->pluck('updated_at')->filter()->max() ?: 'Never',
                'lookup_verification' => $countryReady ? 'Verified' : 'Setup Required',
                'effective_enforcement' => $countryReady ? 'Ready' : 'Degraded',
            ],
            'credentials' => [
                'account_id' => $credsData['account_id'] ?? '',
                'has_license_key' => ! empty($credsData['license_key_encrypted']),
                'masked_key' => ! empty($credsData['license_key_encrypted']) ? '••••••••••••' : 'Not configured',
            ],
            'databases' => $databases,
            'policies' => $policies,
        ]);
    }

    public function saveCredentials(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'account_id' => 'required|string|max:60',
            'license_key' => 'nullable|string|max:120',
        ]);

        $existing = Schema::hasTable('platform_security_notification_settings')
            ? DB::table('platform_security_notification_settings')->where('key', 'maxmind_geoip')->first()
            : null;
        $payload = $existing ? (json_decode((string) $existing->value, true) ?: []) : [];

        $payload['account_id'] = $data['account_id'];
        if (! empty($data['license_key'])) {
            $payload['license_key_encrypted'] = Crypt::encryptString($data['license_key']);
        }

        DB::table('platform_security_notification_settings')->updateOrInsert(
            ['key' => 'maxmind_geoip'],
            [
                'value' => json_encode($payload),
                'updated_by' => Auth::guard('platform')->id(),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return back()->with('success', 'MaxMind credentials saved securely.');
    }

    public function uploadDatabase(Request $request): RedirectResponse
    {
        $request->validate([
            'edition' => 'required|string|in:Country,City,ASN',
            'file' => 'required|file|max:102400',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if ($ext !== 'mmdb') {
            return back()->with('error', 'Invalid file format. Only .mmdb files are accepted.');
        }

        $targetName = "GeoLite2-{$request->input('edition')}.mmdb";
        $file->move($this->geoipDir(), $targetName);

        return back()->with('success', "{$targetName} installed in private storage.");
    }

    public function lookup(Request $request): JsonResponse
    {
        $data = $request->validate(['ip' => 'required|ip']);
        $ip = $data['ip'];

        if (in_array($ip, ['127.0.0.1', '::1'], true) || str_starts_with($ip, '127.')) {
            return response()->json([
                'ip' => $ip,
                'classification' => 'Loopback',
                'country' => null,
                'message' => 'Loopback address — geographic lookup skipped.',
            ]);
        }

        if (preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $ip)) {
            return response()->json([
                'ip' => $ip,
                'classification' => 'Private LAN',
                'country' => null,
                'message' => 'Private LAN address — geographic location unavailable.',
            ]);
        }

        $countryDb = $this->geoipDir() . DIRECTORY_SEPARATOR . 'GeoLite2-Country.mmdb';
        if (! file_exists($countryDb)) {
            return response()->json([
                'ip' => $ip,
                'classification' => 'Public IP — Geographic Location Unknown',
                'country' => null,
                'message' => 'GeoLite2-Country.mmdb is not installed (Setup Required).',
            ]);
        }

        try {
            $reader = new \GeoIp2\Database\Reader($countryDb);
            $record = $reader->country($ip);

            return response()->json([
                'ip' => $ip,
                'classification' => 'Public IP — Geographic Location Resolved',
                'country' => $record->country->name,
                'country_code' => $record->country->isoCode,
                'message' => 'Resolved via local GeoLite2-Country.mmdb.',
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'ip' => $ip,
                'classification' => 'Public IP — Geographic Location Unknown',
                'country' => null,
                'message' => 'Lookup failed: ' . $e->getMessage(),
            ]);
        }
    }
}
