<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Http\Request;

class TrustedClientIpResolver
{
    public function resolve(Request $request): array
    {
        $raw = (string) ($request->getClientIp() ?? '127.0.0.1');

        return $this->classifyIp($raw);
    }

    public function classifyIp(string $ip): array
    {
        $normalized = trim($ip);
        if (str_starts_with($normalized, '::ffff:')) {
            $candidate = substr($normalized, 7);
            if (filter_var($candidate, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
                $normalized = $candidate;
            }
        }

        if (! filter_var($normalized, FILTER_VALIDATE_IP)) {
            return [
                'ip' => $normalized,
                'valid' => false,
                'address_type' => 'invalid',
                'is_public' => false,
            ];
        }

        if ($normalized === '127.0.0.1' || $normalized === '::1') {
            return [
                'ip' => $normalized,
                'valid' => true,
                'address_type' => 'loopback',
                'is_public' => false,
            ];
        }

        $isNotPrivate = filter_var($normalized, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE) !== false;
        if (! $isNotPrivate) {
            return [
                'ip' => $normalized,
                'valid' => true,
                'address_type' => 'private_network',
                'is_public' => false,
            ];
        }

        $isNotReserved = filter_var($normalized, FILTER_VALIDATE_IP, FILTER_FLAG_NO_RES_RANGE) !== false;
        if (! $isNotReserved) {
            return [
                'ip' => $normalized,
                'valid' => true,
                'address_type' => 'reserved',
                'is_public' => false,
            ];
        }

        $isV6 = filter_var($normalized, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;

        return [
            'ip' => $normalized,
            'valid' => true,
            'address_type' => $isV6 ? 'public_ipv6' : 'public_ipv4',
            'is_public' => true,
        ];
    }
}
