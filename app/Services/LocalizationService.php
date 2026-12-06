<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class LocalizationService
{
    public const SUPPORTED_LOCALES = ['en', 'bn'];
    public const NUMERAL_STYLES = ['latin', 'bengali'];
    public const NUMBER_GROUPINGS = ['south_asian', 'international'];
    public const CURRENCY_DISPLAYS = ['symbol_prefix', 'code_prefix', 'symbol_suffix'];
    public const DOCUMENT_LANGUAGES = ['inherit', 'en', 'bn', 'bilingual'];

    /**
     * Resolve effective localization preferences for the given user and optional business.
     */
    public function resolvePreferences(?User $user, ?int $businessId = null): array
    {
        $defaults = [
            'locale' => 'en',
            'numeral_style' => 'latin',
            'number_grouping' => 'south_asian',
            'currency_display' => 'symbol_prefix',
            'document_language' => 'inherit',
        ];

        if (! $user || ! Schema::hasTable('localization_preferences')) {
            $sessionLocale = session('app_locale');
            if (is_string($sessionLocale) && in_array($sessionLocale, self::SUPPORTED_LOCALES, true)) {
                $defaults['locale'] = $sessionLocale;
            }

            return $defaults;
        }

        $record = DB::table('localization_preferences')
            ->where('user_id', $user->id)
            ->when($businessId !== null, fn ($q) => $q->where('business_id', $businessId))
            ->first();

        if (! $record && $businessId !== null) {
            $record = DB::table('localization_preferences')
                ->where('user_id', $user->id)
                ->whereNull('business_id')
                ->first();
        }

        if (! $record) {
            return $defaults;
        }

        return [
            'locale' => in_array($record->locale, self::SUPPORTED_LOCALES, true) ? $record->locale : 'en',
            'numeral_style' => in_array($record->numeral_style, self::NUMERAL_STYLES, true) ? $record->numeral_style : 'latin',
            'number_grouping' => in_array($record->number_grouping, self::NUMBER_GROUPINGS, true) ? $record->number_grouping : 'south_asian',
            'currency_display' => in_array($record->currency_display, self::CURRENCY_DISPLAYS, true) ? $record->currency_display : 'symbol_prefix',
            'document_language' => in_array($record->document_language, self::DOCUMENT_LANGUAGES, true) ? $record->document_language : 'inherit',
        ];
    }

    /**
     * Persist localization preferences for a user.
     */
    public function savePreferences(User $user, ?int $businessId, array $data): array
    {
        $payload = [
            'locale' => in_array($data['locale'] ?? 'en', self::SUPPORTED_LOCALES, true) ? $data['locale'] : 'en',
            'numeral_style' => in_array($data['numeral_style'] ?? 'latin', self::NUMERAL_STYLES, true) ? $data['numeral_style'] : 'latin',
            'number_grouping' => in_array($data['number_grouping'] ?? 'south_asian', self::NUMBER_GROUPINGS, true) ? $data['number_grouping'] : 'south_asian',
            'currency_display' => in_array($data['currency_display'] ?? 'symbol_prefix', self::CURRENCY_DISPLAYS, true) ? $data['currency_display'] : 'symbol_prefix',
            'document_language' => in_array($data['document_language'] ?? 'inherit', self::DOCUMENT_LANGUAGES, true) ? $data['document_language'] : 'inherit',
            'updated_at' => now(),
        ];

        $existing = DB::table('localization_preferences')
            ->where('user_id', $user->id)
            ->where('business_id', $businessId)
            ->first();

        if ($existing) {
            DB::table('localization_preferences')
                ->where('id', $existing->id)
                ->update($payload);
        } else {
            DB::table('localization_preferences')->insert(array_merge($payload, [
                'user_id' => $user->id,
                'business_id' => $businessId,
                'created_at' => now(),
            ]));
        }

        App::setLocale($payload['locale']);
        session(['app_locale' => $payload['locale']]);

        return $this->resolvePreferences($user, $businessId);
    }

    /**
     * Format a number according to grouping and numeral style.
     */
    public function formatNumber(float|int $value, int $decimals = 2, array $prefs = []): string
    {
        $grouping = $prefs['number_grouping'] ?? 'south_asian';
        $numeralStyle = $prefs['numeral_style'] ?? 'latin';

        $negative = $value < 0;
        $abs = abs((float) $value);
        $fixed = number_format($abs, $decimals, '.', '');
        [$intPart, $decPart] = array_pad(explode('.', $fixed), 2, null);

        if ($grouping === 'south_asian') {
            $intFormatted = $this->formatSouthAsianInt($intPart);
        } else {
            $intFormatted = number_format((int) $intPart, 0, '.', ',');
        }

        $result = ($negative ? '-' : '') . $intFormatted . ($decPart !== null && $decimals > 0 ? '.' . $decPart : '');

        if ($numeralStyle === 'bengali') {
            $result = $this->toBengaliDigits($result);
        }

        return $result;
    }

    /**
     * Format a currency amount in BDT.
     */
    public function formatCurrency(float|int $value, array $prefs = [], int $decimals = 2): string
    {
        $formatted = $this->formatNumber($value, $decimals, $prefs);
        $display = $prefs['currency_display'] ?? 'symbol_prefix';

        return match ($display) {
            'code_prefix' => 'BDT ' . $formatted,
            'symbol_suffix' => $formatted . ' ৳',
            default => '৳ ' . $formatted,
        };
    }

    private function formatSouthAsianInt(string $digits): string
    {
        $len = strlen($digits);
        if ($len <= 3) {
            return $digits;
        }

        $lastThree = substr($digits, -3);
        $rest = substr($digits, 0, -3);
        $restFormatted = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);

        return $restFormatted . ',' . $lastThree;
    }

    private function toBengaliDigits(string $input): string
    {
        return strtr($input, [
            '0' => '০',
            '1' => '১',
            '2' => '২',
            '3' => '৩',
            '4' => '৪',
            '5' => '৫',
            '6' => '৬',
            '7' => '৭',
            '8' => '৮',
            '9' => '৯',
        ]);
    }

    /**
     * Return shared Inertia localization payload.
     */
    public function sharedPayload(?User $user, ?int $businessId = null): array
    {
        $prefs = $this->resolvePreferences($user, $businessId);
        App::setLocale($prefs['locale']);

        return [
            'locale' => $prefs['locale'],
            'numeral_style' => $prefs['numeral_style'],
            'number_grouping' => $prefs['number_grouping'],
            'currency_display' => $prefs['currency_display'],
            'document_language' => $prefs['document_language'],
            'supported_locales' => [
                ['code' => 'en', 'name' => 'English', 'native_name' => 'English'],
                ['code' => 'bn', 'name' => 'Bangla', 'native_name' => 'বাংলা'],
            ],
        ];
    }
}
