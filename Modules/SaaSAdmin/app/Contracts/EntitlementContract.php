<?php

namespace Modules\SaaSAdmin\Contracts;

interface EntitlementContract
{
    public function hasModule(int $businessId, string $moduleName): bool;

    public function hasFeature(int $businessId, string $featureKey): bool;

    public function getResourceLimit(int $businessId, string $resourceKey): ?int;

    public function isUnlimited(int $businessId, string $resourceKey): bool;

    public function getPublishedVersion(int $packageId): ?array;
}
