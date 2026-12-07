<?php

namespace Modules\SaaSAdmin\Services\Security;

use GeoIp2\Database\Reader;
use GeoIp2\Exception\AddressNotFoundException;

class GeoLocationService
{
    public function __construct(private readonly TrustedClientIpResolver $ipResolver)
    {
    }

    public function getDatabasePaths(): array
    {
        $base = storage_path('app/private/geoip');

        return [
            'country' => $base . DIRECTORY_SEPARATOR . 'GeoLite2-Country.mmdb',
            'city' => $base . DIRECTORY_SEPARATOR . 'GeoLite2-City.mmdb',
            'asn' => $base . DIRECTORY_SEPARATOR . 'GeoLite2-ASN.mmdb',
        ];
    }

    public function getProviderStatus(): array
    {
        $paths = $this->getDatabasePaths();
        $databases = [];
        foreach ($paths as $edition => $path) {
            $exists = file_exists($path) && is_readable($path);
            $databases[$edition] = [
                'edition' => 'GeoLite2-' . ucfirst($edition),
                'available' => $exists,
                'size_bytes' => $exists ? filesize($path) : null,
                'updated_at' => $exists ? date('c', filemtime($path)) : null,
            ];
        }

        $configured = ! empty(config('services.maxmind.account_id')) && ! empty(config('services.maxmind.license_key'));
        $anyDb = $databases['country']['available'] || $databases['city']['available'];

        return [
            'provider' => 'MaxMind GeoLite2',
            'credentials_status' => $configured ? 'Configured' : 'Not Configured',
            'lookup_available' => $anyDb,
            'status' => $anyDb ? 'Available' : ($configured ? 'Databases Missing' : 'Setup Required'),
            'databases' => $databases,
        ];
    }

    public function lookup(string $ip): array
    {
        $ipInfo = $this->ipResolver->classifyIp($ip);
        $base = [
            'ip' => $ipInfo['ip'],
            'address_type' => $ipInfo['address_type'],
            'country_code' => null,
            'country_name' => null,
            'region' => null,
            'city' => null,
            'latitude' => null,
            'longitude' => null,
            'accuracy_radius' => null,
            'timezone' => null,
            'asn' => null,
            'network_org' => null,
            'provider' => 'maxmind_geolite2',
            'lookup_status' => 'resolved',
            'lookup_timestamp' => now()->toIso8601String(),
        ];

        if (! $ipInfo['valid']) {
            return array_merge($base, ['lookup_status' => 'not_found']);
        }

        if (! $ipInfo['is_public']) {
            return array_merge($base, ['lookup_status' => $ipInfo['address_type']]);
        }

        $paths = $this->getDatabasePaths();
        $cityPath = $paths['city'];
        $countryPath = $paths['country'];
        $asnPath = $paths['asn'];

        if (! file_exists($cityPath) && ! file_exists($countryPath)) {
            return array_merge($base, ['lookup_status' => 'database_unavailable']);
        }

        try {
            if (file_exists($cityPath)) {
                $reader = new Reader($cityPath);
                $record = $reader->city($ipInfo['ip']);
                $base['country_code'] = $record->country->isoCode;
                $base['country_name'] = $record->country->name;
                $base['region'] = $record->mostSpecificSubdivision->name;
                $base['city'] = $record->city->name;
                $base['latitude'] = $record->location->latitude;
                $base['longitude'] = $record->location->longitude;
                $base['accuracy_radius'] = $record->location->accuracyRadius;
                $base['timezone'] = $record->location->timeZone;
            } elseif (file_exists($countryPath)) {
                $reader = new Reader($countryPath);
                $record = $reader->country($ipInfo['ip']);
                $base['country_code'] = $record->country->isoCode;
                $base['country_name'] = $record->country->name;
            }

            if (file_exists($asnPath)) {
                $asnReader = new Reader($asnPath);
                $asnRecord = $asnReader->asn($ipInfo['ip']);
                $base['asn'] = $asnRecord->autonomousSystemNumber;
                $base['network_org'] = $asnRecord->autonomousSystemOrganization;
            }
        } catch (AddressNotFoundException) {
            return array_merge($base, ['lookup_status' => 'not_found']);
        } catch (\Throwable) {
            return array_merge($base, ['lookup_status' => 'provider_unavailable']);
        }

        return $base;
    }
}
