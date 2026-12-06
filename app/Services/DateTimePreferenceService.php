<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DateTimePreferenceService
{
    public const DEFAULTS = [
        'display_mode' => 'date_time',
        'date_format' => 'DD-MMM-YYYY',
        'time_format' => '12h',
        'separator' => 'space',
        'language' => 'app',
        'numerals' => 'en',
        'enforce_business_default' => false,
        'use_business_default' => true,
    ];

    public const SUPPORTED_DATE_FORMATS = [
        'DD-MMM-YYYY' => 'd-M-Y',
        'DD-Mmm-YYYY' => 'd-M-Y',
        'DD-mmm-yyyy' => 'd-M-Y',
        'DD MMM YYYY' => 'd M Y',
        'DD Mmm YYYY' => 'd M Y',
        'DD, Mmm YYYY' => 'd, M Y',
        'DD MMMM YYYY' => 'd F Y',
        'DD, MMMM YYYY' => 'd, F Y',
        'DD/MM/YYYY' => 'd/m/Y',
        'DD/MM/YY' => 'd/m/y',
        'DD-MM-YYYY' => 'd-m-Y',
        'DD-MM-YY' => 'd-m-y',
        'DD.MM.YYYY' => 'd.m.Y',
        'YYYY-MM-DD' => 'Y-m-d',
        'YYYY/MM/DD' => 'Y/m/d',
        'MM/DD/YYYY' => 'm/d/Y',
        'MM-DD-YYYY' => 'm-d-Y',
        'MMM DD, YYYY' => 'M d, Y',
        'MMMM DD, YYYY' => 'F d, Y',
        'DDDD, DD MMMM YYYY' => 'l, d F Y',
    ];

    public const SUPPORTED_TIME_FORMATS = [
        '12h' => 'h:i A',
        '12h_seconds' => 'h:i:s A',
        '12h_compact' => 'g:i A',
        '24h' => 'H:i',
        '24h_seconds' => 'H:i:s',
        '12h_lower' => 'h:i a',
    ];

    public const SUPPORTED_SEPARATORS = [
        'space' => ' ',
        'comma' => ', ',
        'pipe' => ' | ',
        'dash' => ' - ',
        'at' => ' at ',
        'newline' => "\n",
    ];

    public function resolve(?int $businessId, ?int $userId, string $timezone = 'Asia/Dhaka'): array
    {
        $effective = array_merge(self::DEFAULTS, ['timezone' => $timezone]);

        if (! $businessId || ! Schema::hasTable('date_time_preferences')) {
            return $effective;
        }

        $businessPref = DB::table('date_time_preferences')
            ->where('business_id', $businessId)
            ->whereNull('user_id')
            ->first();

        if ($businessPref) {
            $effective = array_merge($effective, [
                'display_mode' => $businessPref->display_mode,
                'date_format' => $businessPref->date_format,
                'time_format' => $businessPref->time_format,
                'separator' => $businessPref->separator,
                'language' => $businessPref->language,
                'numerals' => $businessPref->numerals,
                'enforce_business_default' => (bool) $businessPref->enforce_business_default,
            ]);
        }

        if ($userId && ! $effective['enforce_business_default']) {
            $userPref = DB::table('date_time_preferences')
                ->where('business_id', $businessId)
                ->where('user_id', $userId)
                ->first();

            if ($userPref && ! $userPref->use_business_default) {
                $effective = array_merge($effective, [
                    'display_mode' => $userPref->display_mode,
                    'date_format' => $userPref->date_format,
                    'time_format' => $userPref->time_format,
                    'separator' => $userPref->separator,
                    'language' => $userPref->language,
                    'numerals' => $userPref->numerals,
                    'use_business_default' => false,
                ]);
            }
        }

        return $effective;
    }

    public function save(int $businessId, ?int $userId, string $scope, array $data): array
    {
        $targetUserId = $scope === 'business' ? null : $userId;

        DB::table('date_time_preferences')->updateOrInsert(
            ['business_id' => $businessId, 'user_id' => $targetUserId],
            [
                'display_mode' => $data['display_mode'],
                'date_format' => $data['date_format'],
                'time_format' => $data['time_format'],
                'separator' => $data['separator'],
                'language' => $data['language'],
                'numerals' => $data['numerals'],
                'enforce_business_default' => (bool) ($data['enforce_business_default'] ?? false),
                'use_business_default' => (bool) ($data['use_business_default'] ?? ($scope === 'business')),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return $this->resolve($businessId, $userId);
    }

    public function formatDate(?string $value, array $prefs): string
    {
        if (! $value) {
            return 'Not Available';
        }

        try {
            $dt = Carbon::parse($value, $prefs['timezone'] ?? 'Asia/Dhaka');
        } catch (\Throwable) {
            return 'Not Available';
        }

        $formatId = $prefs['date_format'] ?? 'DD-MMM-YYYY';
        $phpFormat = self::SUPPORTED_DATE_FORMATS[$formatId] ?? 'd-M-Y';
        $formatted = $dt->format($phpFormat);

        if ($formatId === 'DD-MMM-YYYY' || $formatId === 'DD MMM YYYY') {
            $formatted = strtoupper($formatted);
        } elseif ($formatId === 'DD-mmm-yyyy') {
            $formatted = strtolower($formatted);
        }

        return $this->applyNumerals($formatted, $prefs['numerals'] ?? 'en');
    }

    public function formatDateTime(?string $value, array $prefs): string
    {
        if (! $value) {
            return 'Not Available';
        }

        $datePart = $this->formatDate($value, $prefs);
        if (($prefs['display_mode'] ?? 'date_time') === 'date_only') {
            return $datePart;
        }

        try {
            $dt = Carbon::parse($value, $prefs['timezone'] ?? 'Asia/Dhaka');
        } catch (\Throwable) {
            return $datePart;
        }

        $timeFormat = self::SUPPORTED_TIME_FORMATS[$prefs['time_format'] ?? '12h'] ?? 'h:i A';
        $timePart = $this->applyNumerals($dt->format($timeFormat), $prefs['numerals'] ?? 'en');
        $sep = self::SUPPORTED_SEPARATORS[$prefs['separator'] ?? 'space'] ?? ' ';

        return $datePart . $sep . $timePart;
    }

    private function applyNumerals(string $text, string $numerals): string
    {
        if ($numerals !== 'bn') {
            return $text;
        }

        return strtr($text, [
            '0' => '০', '1' => '১', '2' => '২', '3' => '৩', '4' => '৪',
            '5' => '৫', '6' => '৬', '7' => '৭', '8' => '৮', '9' => '৯',
        ]);
    }
}
