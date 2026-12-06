import { DateTimePreferences, DEFAULT_DATE_TIME_PREFERENCES, formatDate, formatDateTime, formatTime } from '@/lib/date-time';
import { usePage } from '@inertiajs/react';

export function useDateTime() {
    const { dateTimePreferences } = usePage<{ dateTimePreferences?: DateTimePreferences }>().props;
    const prefs = dateTimePreferences ?? DEFAULT_DATE_TIME_PREFERENCES;

    return {
        prefs,
        formatDate: (value: string | Date | null | undefined) => formatDate(value, prefs),
        formatTime: (value: string | Date | null | undefined) => formatTime(value, prefs),
        formatDateTime: (value: string | Date | null | undefined) => formatDateTime(value, prefs),
    };
}
