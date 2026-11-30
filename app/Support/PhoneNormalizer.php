<?php

namespace App\Support;

class PhoneNormalizer
{
    /**
     * Normalize a Bangladesh mobile number to +8801XXXXXXXXX format, or return null if empty.
     */
    public static function normalize(?string $phone): ?string
    {
        if ($phone === null) {
            return null;
        }

        $cleaned = preg_replace('/[\s\-().]+/', '', trim($phone));
        if ($cleaned === '' || $cleaned === null) {
            return null;
        }

        if (preg_match('/^01[3-9]\d{8}$/', $cleaned)) {
            return '+880'.substr($cleaned, 1);
        }

        if (preg_match('/^8801[3-9]\d{8}$/', $cleaned)) {
            return '+'.$cleaned;
        }

        if (preg_match('/^\+8801[3-9]\d{8}$/', $cleaned)) {
            return $cleaned;
        }

        return $cleaned;
    }

    /**
     * Regex pattern for valid normalized Bangladesh mobile numbers.
     */
    public static function validationRegex(): string
    {
        return '/^\+8801[3-9]\d{8}$/';
    }
}
