export interface DateTimePreferences {
    display_mode: 'date_only' | 'date_time';
    date_format: string;
    time_format: string;
    separator: 'space' | 'comma' | 'pipe' | 'dash' | 'at' | 'newline';
    language: 'app' | 'en' | 'bn';
    numerals: 'en' | 'bn' | 'app';
    timezone: string;
    enforce_business_default?: boolean;
    use_business_default?: boolean;
}

export const DEFAULT_DATE_TIME_PREFERENCES: DateTimePreferences = {
    display_mode: 'date_time',
    date_format: 'DD-MMM-YYYY',
    time_format: '12h',
    separator: 'space',
    language: 'app',
    numerals: 'en',
    timezone: 'Asia/Dhaka',
    enforce_business_default: false,
    use_business_default: true,
};

const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBanglaDigits(input: string): string {
    return input.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

function parseParts(value: string | Date | null | undefined, timezone = 'Asia/Dhaka') {
    if (!value) return null;
    const raw = typeof value === 'string' ? value.trim() : value;
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const [y, m, d] = raw.split('-').map(Number);
        return { year: y, month: m - 1, day: d, hour: 0, minute: 0, second: 0, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), isDateOnly: true };
    }
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) return null;

    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        weekday: 'short',
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
        year: Number(parts.year),
        month: Number(parts.month) - 1,
        day: Number(parts.day),
        hour: Number(parts.hour) % 24,
        minute: Number(parts.minute),
        second: Number(parts.second),
        weekday: weekdayMap[parts.weekday] ?? d.getDay(),
        isDateOnly: false,
    };
}

export function formatDate(value: string | Date | null | undefined, prefs: DateTimePreferences = DEFAULT_DATE_TIME_PREFERENCES): string {
    const p = parseParts(value, prefs.timezone);
    if (!p) return 'Not Available';

    const dd = pad2(p.day);
    const mm = pad2(p.month + 1);
    const yyyy = String(p.year);
    const yy = yyyy.slice(-2);
    const useBn = prefs.language === 'bn';
    const mShort = useBn ? MONTHS_BN[p.month] : MONTHS_SHORT_EN[p.month];
    const mFull = useBn ? MONTHS_BN[p.month] : MONTHS_FULL_EN[p.month];
    const dayName = useBn ? DAYS_BN[p.weekday] : DAYS_EN[p.weekday];

    let out = '';
    switch (prefs.date_format) {
        case 'DD-MMM-YYYY': out = `${dd}-${mShort.toUpperCase()}-${yyyy}`; break;
        case 'DD-Mmm-YYYY': out = `${dd}-${mShort}-${yyyy}`; break;
        case 'DD-mmm-yyyy': out = `${dd}-${mShort.toLowerCase()}-${yyyy}`; break;
        case 'DD MMM YYYY': out = `${dd} ${mShort.toUpperCase()} ${yyyy}`; break;
        case 'DD Mmm YYYY': out = `${dd} ${mShort} ${yyyy}`; break;
        case 'DD, Mmm YYYY': out = `${dd}, ${mShort} ${yyyy}`; break;
        case 'DD MMMM YYYY': out = `${dd} ${mFull} ${yyyy}`; break;
        case 'DD, MMMM YYYY': out = `${dd}, ${mFull} ${yyyy}`; break;
        case 'DD/MM/YYYY': out = `${dd}/${mm}/${yyyy}`; break;
        case 'DD/MM/YY': out = `${dd}/${mm}/${yy}`; break;
        case 'DD-MM-YYYY': out = `${dd}-${mm}-${yyyy}`; break;
        case 'DD-MM-YY': out = `${dd}-${mm}-${yy}`; break;
        case 'DD.MM.YYYY': out = `${dd}.${mm}.${yyyy}`; break;
        case 'YYYY-MM-DD': out = `${yyyy}-${mm}-${dd}`; break;
        case 'YYYY/MM/DD': out = `${yyyy}/${mm}/${dd}`; break;
        case 'MM/DD/YYYY': out = `${mm}/${dd}/${yyyy}`; break;
        case 'MM-DD-YYYY': out = `${mm}-${dd}-${yyyy}`; break;
        case 'MMM DD, YYYY': out = `${mShort} ${dd}, ${yyyy}`; break;
        case 'MMMM DD, YYYY': out = `${mFull} ${dd}, ${yyyy}`; break;
        case 'DDDD, DD MMMM YYYY': out = `${dayName}, ${dd} ${mFull} ${yyyy}`; break;
        default: out = `${dd}-${mShort.toUpperCase()}-${yyyy}`;
    }

    return prefs.numerals === 'bn' ? toBanglaDigits(out) : out;
}

export function formatTime(value: string | Date | null | undefined, prefs: DateTimePreferences = DEFAULT_DATE_TIME_PREFERENCES): string {
    const p = parseParts(value, prefs.timezone);
    if (!p) return 'Not Available';

    const h12 = p.hour % 12 || 12;
    const ampm = p.hour >= 12 ? 'PM' : 'AM';
    let out = '';

    switch (prefs.time_format) {
        case '12h_seconds': out = `${pad2(h12)}:${pad2(p.minute)}:${pad2(p.second)} ${ampm}`; break;
        case '12h_compact': out = `${h12}:${pad2(p.minute)} ${ampm}`; break;
        case '24h': out = `${pad2(p.hour)}:${pad2(p.minute)}`; break;
        case '24h_seconds': out = `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`; break;
        case '12h_lower': out = `${pad2(h12)}:${pad2(p.minute)} ${ampm.toLowerCase()}`; break;
        default: out = `${pad2(h12)}:${pad2(p.minute)} ${ampm}`;
    }

    return prefs.numerals === 'bn' ? toBanglaDigits(out) : out;
}

export function formatDateTime(value: string | Date | null | undefined, prefs: DateTimePreferences = DEFAULT_DATE_TIME_PREFERENCES): string {
    const p = parseParts(value, prefs.timezone);
    if (!p) return 'Not Available';
    const datePart = formatDate(value, prefs);
    if (p.isDateOnly || prefs.display_mode === 'date_only') {
        return datePart;
    }
    const timePart = formatTime(value, prefs);
    const sepMap: Record<string, string> = {
        space: ' ',
        comma: ', ',
        pipe: ' | ',
        dash: ' - ',
        at: ' at ',
        newline: '\n',
    };
    return `${datePart}${sepMap[prefs.separator] ?? ' '}${timePart}`;
}
