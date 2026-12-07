<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class GeographicPolicyEvaluator
{
    public function __construct(private readonly GeoLocationService $geo)
    {
    }

    public function evaluate(string $ip, array $context = []): array
    {
        $location = $this->geo->lookup($ip);
        if (! empty($context['country_override'])) {
            $location['country_code'] = strtoupper((string) $context['country_override']);
        }

        if (! Schema::hasTable('platform_geo_policies')) {
            return $this->result('allow', 'No geographic policy table configured.', $location);
        }

        $policies = DB::table('platform_geo_policies')
            ->where('status', 'active')
            ->orderBy('priority')
            ->orderBy('id')
            ->get();

        if ($policies->isEmpty()) {
            return $this->result('allow', 'No active geographic policies.', $location);
        }

        $routeCategory = $context['route_category'] ?? 'platform';

        foreach ($policies as $policy) {
            if ($policy->mode === 'disabled') {
                continue;
            }

            if ($policy->scope === 'saas_admin' && $routeCategory !== 'saas_admin') {
                continue;
            }

            $ipRules = json_decode($policy->ip_rules ?? '[]', true) ?: [];
            foreach ($ipRules as $rule) {
                if (! empty($rule['cidr']) && $this->ipMatchesCidr($location['ip'], $rule['cidr'])) {
                    $action = $rule['action'] ?? 'allow';
                    if ($policy->mode === 'monitor_only') {
                        return $this->result('monitor', "Monitor-only IP rule matched ({$rule['cidr']})", $location, $policy);
                    }

                    return $this->result($action === 'deny' ? 'deny' : 'allow', "Matched IP rule {$rule['cidr']}", $location, $policy);
                }
            }

            if (in_array($location['address_type'], ['loopback', 'private_network', 'reserved'], true)) {
                if ($policy->private_network_action === 'deny' && $policy->mode !== 'monitor_only') {
                    return $this->result('deny', 'Private/loopback network denied by policy.', $location, $policy);
                }

                return $this->result(
                    $policy->mode === 'monitor_only' ? 'monitor' : 'allow',
                    'Private/loopback network allowed.',
                    $location,
                    $policy
                );
            }

            $countries = array_map('strtoupper', json_decode($policy->countries ?? '[]', true) ?: []);
            $countryCode = strtoupper((string) ($location['country_code'] ?? ''));

            if ($countryCode === '') {
                $fallback = $policy->unknown_location_action === 'deny' ? 'deny' : 'allow';
                if ($policy->mode === 'monitor_only') {
                    return $this->result('monitor', "Monitor-only: unknown location ({$fallback})", $location, $policy);
                }

                return $this->result($fallback, 'Unknown location fallback applied.', $location, $policy);
            }

            if ($policy->mode === 'allowlist') {
                $allowed = in_array($countryCode, $countries, true);

                return $this->result(
                    $allowed ? 'allow' : 'deny',
                    $allowed ? "Country {$countryCode} is in allowlist." : "Country {$countryCode} is not in allowlist.",
                    $location,
                    $policy
                );
            }

            if ($policy->mode === 'blocklist') {
                $blocked = in_array($countryCode, $countries, true);

                return $this->result(
                    $blocked ? 'deny' : 'allow',
                    $blocked ? "Country {$countryCode} is in blocklist." : "Country {$countryCode} is not blocked.",
                    $location,
                    $policy
                );
            }

            if ($policy->mode === 'monitor_only') {
                return $this->result('monitor', "Monitor-only evaluation for {$countryCode}.", $location, $policy);
            }
        }

        return $this->result('allow', 'Default allow.', $location);
    }

    public function ipMatchesCidr(string $ip, string $cidr): bool
    {
        if (! str_contains($cidr, '/')) {
            return $ip === $cidr;
        }

        [$subnet, $mask] = explode('/', $cidr, 2);
        $ipBin = @inet_pton($ip);
        $subnetBin = @inet_pton($subnet);
        if ($ipBin === false || $subnetBin === false || strlen($ipBin) !== strlen($subnetBin)) {
            return false;
        }

        $maskBits = (int) $mask;
        $maxBits = strlen($ipBin) * 8;
        if ($maskBits < 0 || $maskBits > $maxBits) {
            return false;
        }

        $bytes = intdiv($maskBits, 8);
        $remainder = $maskBits % 8;

        if ($bytes > 0 && substr($ipBin, 0, $bytes) !== substr($subnetBin, 0, $bytes)) {
            return false;
        }

        if ($remainder > 0) {
            $maskByte = 0xFF << (8 - $remainder) & 0xFF;
            if ((ord($ipBin[$bytes]) & $maskByte) !== (ord($subnetBin[$bytes]) & $maskByte)) {
                return false;
            }
        }

        return true;
    }

    private function result(string $decision, string $reason, array $location, ?object $policy = null): array
    {
        return [
            'decision' => $decision,
            'http_status' => $decision === 'deny' ? 403 : 200,
            'reason' => $reason,
            'policy_id' => $policy?->id,
            'policy_code' => $policy?->code,
            'policy_name' => $policy?->name,
            'enforcement_mode' => $policy?->mode ?? 'disabled',
            'location' => $location,
            'evaluated_at' => now()->toIso8601String(),
        ];
    }
}
