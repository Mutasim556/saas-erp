<?php

namespace Modules\Grocery\Enums;

enum ExpiryStatus: string
{
    case Safe = 'safe';
    case ExpiringSoon = 'expiring_soon';
    case NearExpiry = 'near_expiry';
    case Critical = 'critical';
    case ExpiresToday = 'expires_today';
    case Expired = 'expired';
    case Unknown = 'unknown';
    case NotApplicable = 'not_applicable';

    public function label(): string
    {
        return match ($this) {
            self::Safe => 'Safe',
            self::ExpiringSoon => 'Expiring Soon',
            self::NearExpiry => 'Near Expiry',
            self::Critical => 'Critical',
            self::ExpiresToday => 'Expires Today',
            self::Expired => 'Expired',
            self::Unknown => 'Unknown',
            self::NotApplicable => 'Not Applicable',
        };
    }
}
