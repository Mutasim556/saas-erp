import { usePage } from '@inertiajs/react';

export interface LocalizationPreferences {
    locale: 'en' | 'bn';
    numeral_style: 'latin' | 'bengali';
    number_grouping: 'south_asian' | 'international';
    currency_display: 'symbol_prefix' | 'code_prefix' | 'symbol_suffix';
    document_language: 'inherit' | 'en' | 'bn' | 'bilingual';
    supported_locales?: Array<{
        code: 'en' | 'bn';
        name: string;
        native_name: string;
    }>;
}

const DEFAULT_PREFS: LocalizationPreferences = {
    locale: 'en',
    numeral_style: 'latin',
    number_grouping: 'south_asian',
    currency_display: 'symbol_prefix',
    document_language: 'inherit',
};

const DICTIONARY: Record<'en' | 'bn', Record<string, string>> = {
    en: {
        'settings.localization.title': 'Language & Regional Preferences',
        'settings.localization.subtitle': 'Configure interface language, numeral style, South Asian or international grouping, and BDT currency display.',
        'settings.localization.language_section': 'Interface Language',
        'settings.localization.numeral_section': 'Numeral Style',
        'settings.localization.grouping_section': 'Number Grouping',
        'settings.localization.currency_section': 'Currency Display (BDT)',
        'settings.localization.document_section': 'Document & Print Language',
        'settings.localization.datetime_section': 'Date & Time Format',
        'settings.localization.datetime_note': 'Date format, time format, and timezone (Asia/Dhaka) are managed in Date & Time settings.',
        'settings.localization.datetime_link': 'Open Date & Time Settings',
        'settings.localization.live_preview': 'Live Preview',
        'settings.localization.save': 'Save Preferences',
        'settings.localization.saved': 'Localization preferences saved.',
        'common.language': 'Language',
        'common.english': 'English',
        'common.bangla': 'বাংলা',
        'common.dashboard': 'Dashboard',
        'common.settings': 'Settings',
        'common.save': 'Save',
        'common.cancel': 'Cancel',
        'access_review.title': 'Employee Effective Access Review',
        'access_review.subtitle': 'Inspect employee permissions, workplace restrictions and actual authorization decisions.',
        'access_review.select_employee': 'Select Employee',
        'access_review.evaluate': 'Evaluate Access',
        'access_review.allowed': 'Access Allowed',
        'access_review.denied': 'Access Denied',
        'access_review.not_evaluated': 'Not Evaluated',
        'access_review.context_required': 'Context Required',
        'access_review.no_employees_title': 'No Employees Registered',
        'access_review.no_employees_desc': 'Register an employee and configure their role, login access and workplace assignments before reviewing effective permissions.',
        'access_review.permission_granted': 'Permission Granted',
        'access_review.permission_missing': 'Permission Missing',
        'access_review.cashier_shift': 'Cashier Shift',
        'security.title': 'Business Security Center',
        'security.subtitle': 'Monitor authentication activity, employee sessions and business access protection.',
        'security.successful_logins': 'Successful Logins',
        'security.failed_attempts': 'Failed Attempts',
        'security.active_sessions': 'Active Sessions',
        'security.security_alerts': 'Security Alerts',
        'audit.title': 'Business Audit Trail',
        'audit.subtitle': 'Review recorded business changes, transaction history and employee accountability.',
        'audit.recorded_events': 'Recorded Events',
        'audit.no_events': 'No Audit Events Recorded',
        'activity.title': 'Employee Activity & Accountability',
        'activity.subtitle': 'Review employee transactions, operational activity and administrative changes.',
        'activity.actor_not_recorded': 'Actor Not Recorded',
        'sessions.title': 'Active Sessions',
        'sessions.subtitle': 'Monitor authenticated devices and manage authorized account sessions.',
        'sessions.current_session': 'Current Session',
        'sessions.your_current': 'Your Current Session',
        'sessions.revoke': 'Revoke Session',
        'sessions.last_activity': 'Last Activity',
        'login_history.title': 'Login History',
        'login_history.subtitle': 'Review recorded authentication attempts and account access activity.',
        'login_history.no_events': 'No Login Events Recorded',
        'payments.title': 'Payment Methods & Financial Accounts',
        'payments.subtitle': 'Configure how your business receives, pays and verifies money across ERP modules.',
        'payments.methods': 'Payment Methods',
        'payments.accounts': 'Receiving Accounts',
        'payments.new_method': 'New Payment Method',
        'payments.new_account': 'New Financial Account',
        'payments.audit_history': 'Audit History',
        'printing.title': 'Print & Invoice Settings',
        'printing.subtitle': 'Customize invoices, thermal receipts, business branding and printer configurations.',
        'printing.live_preview': 'Live Document Preview',
        'printing.paper_size': 'Paper Size',
        'printing.printer_profiles': 'Printer Profiles',
        'printing.templates': 'Invoice Templates',
        'printing.test_print': 'Test Print',
        'backups.title': 'Backup & Recovery Center',
        'backups.subtitle': 'Protect business data, manage recoverable backups and verify recovery readiness.',
        'backups.create': 'Create Backup',
        'backups.history': 'Backup History',
        'backups.schedules': 'Backup Schedules',
        'backups.storage': 'Storage Location',
        'backups.recovery': 'Recovery Center',
        'protection.title': 'Security Protection Center',
        'protection.subtitle': 'Review application access controls, business isolation and data protection.',
        'protection.data_title': 'Data Protection',
        'protection.events_title': 'Security Events',
        'protection.verified_controls': 'Verified Controls',
    },
    bn: {
        'settings.localization.title': 'ভাষা ও আঞ্চলিক পছন্দসমূহ',
        'settings.localization.subtitle': 'ইন্টারফেসের ভাষা, সংখ্যার ধরন, দক্ষিণ এশীয় বা আন্তর্জাতিক গ্রুপিং এবং BDT মুদ্রা প্রদর্শন কনফিগার করুন।',
        'settings.localization.language_section': 'ইন্টারফেস ভাষা',
        'settings.localization.numeral_section': 'সংখ্যার ধরন',
        'settings.localization.grouping_section': 'সংখ্যা গ্রুপিং',
        'settings.localization.currency_section': 'মুদ্রা প্রদর্শন (BDT)',
        'settings.localization.document_section': 'ডকুমেন্ট ও প্রিন্ট ভাষা',
        'settings.localization.datetime_section': 'তারিখ ও সময় ফরম্যাট',
        'settings.localization.datetime_note': 'তারিখ, সময় এবং টাইমজোন (Asia/Dhaka) তারিখ ও সময় সেটিংস থেকে পরিচালিত হয়।',
        'settings.localization.datetime_link': 'তারিখ ও সময় সেটিংস খুলুন',
        'settings.localization.live_preview': 'লাইভ প্রিভিউ',
        'settings.localization.save': 'পছন্দ সংরক্ষণ করুন',
        'settings.localization.saved': 'ভাষা ও আঞ্চলিক পছন্দ সংরক্ষিত হয়েছে।',
        'common.language': 'ভাষা',
        'common.english': 'English',
        'common.bangla': 'বাংলা',
        'common.dashboard': 'ড্যাশবোর্ড',
        'common.settings': 'সেটিংস',
        'common.save': 'সংরক্ষণ',
        'common.cancel': 'বাতিল',
        'access_review.title': 'কর্মচারীর প্রবেশাধিকার পর্যালোচনা',
        'access_review.subtitle': 'কর্মচারীর অনুমতি, কর্মস্থলের সীমাবদ্ধতা এবং প্রকৃত অনুমোদনের সিদ্ধান্ত পর্যালোচনা করুন।',
        'access_review.select_employee': 'কর্মচারী নির্বাচন করুন',
        'access_review.evaluate': 'প্রবেশাধিকার যাচাই করুন',
        'access_review.allowed': 'প্রবেশাধিকার অনুমোদিত',
        'access_review.denied': 'প্রবেশাধিকার প্রত্যাখ্যাত',
        'access_review.not_evaluated': 'যাচাই করা হয়নি',
        'access_review.context_required': 'প্রসঙ্গ প্রয়োজন',
        'access_review.no_employees_title': 'কোনো কর্মচারী নিবন্ধিত নেই',
        'access_review.no_employees_desc': 'কার্যকর অনুমতি পর্যালোচনা করার আগে একজন কর্মচারী নিবন্ধন করুন এবং তার ভূমিকা, লগইন ও কর্মস্থল নির্ধারণ করুন।',
        'access_review.permission_granted': 'অনুমতি রয়েছে',
        'access_review.permission_missing': 'প্রয়োজনীয় অনুমতি নেই',
        'access_review.cashier_shift': 'ক্যাশিয়ার শিফট',
        'security.title': 'ব্যবসায়িক নিরাপত্তা কেন্দ্র',
        'security.subtitle': 'প্রমাণীকরণ কার্যক্রম, কর্মচারী সেশন এবং ব্যবসায়িক প্রবেশাধিকার সুরক্ষা পর্যবেক্ষণ করুন।',
        'security.successful_logins': 'সফল লগইন',
        'security.failed_attempts': 'ব্যর্থ লগইন প্রচেষ্টা',
        'security.active_sessions': 'সক্রিয় সেশন',
        'security.security_alerts': 'নিরাপত্তা সতর্কতা',
        'audit.title': 'ব্যবসায়িক নিরীক্ষা লগ',
        'audit.subtitle': 'রেকর্ডকৃত ব্যবসায়িক পরিবর্তন, লেনদেনের ইতিহাস এবং কর্মচারীর জবাবদিহিতা পর্যালোচনা করুন।',
        'audit.recorded_events': 'রেকর্ডকৃত কার্যক্রম',
        'audit.no_events': 'কোনো নিরীক্ষা কার্যক্রম রেকর্ড করা হয়নি',
        'activity.title': 'কর্মচারীর কার্যক্রম',
        'activity.subtitle': 'কর্মচারীর লেনদেন, পরিচালন কার্যক্রম এবং প্রশাসনিক পরিবর্তন পর্যালোচনা করুন।',
        'activity.actor_not_recorded': 'কার্যসম্পাদনকারীর তথ্য রেকর্ড করা হয়নি',
        'sessions.title': 'সক্রিয় সেশন',
        'sessions.subtitle': 'প্রমাণীকৃত ডিভাইস পর্যবেক্ষণ করুন এবং অনুমোদিত অ্যাকাউন্ট সেশন পরিচালনা করুন।',
        'sessions.current_session': 'বর্তমান সেশন',
        'sessions.your_current': 'আপনার বর্তমান সেশন',
        'sessions.revoke': 'সেশন বাতিল করুন',
        'sessions.last_activity': 'সর্বশেষ কার্যক্রম',
        'login_history.title': 'লগইন ইতিহাস',
        'login_history.subtitle': 'রেকর্ডকৃত প্রমাণীকরণ প্রচেষ্টা এবং অ্যাকাউন্ট অ্যাক্সেস কার্যক্রম পর্যালোচনা করুন।',
        'login_history.no_events': 'কোনো লগইন কার্যক্রম রেকর্ড করা হয়নি',
        'payments.title': 'পরিশোধের পদ্ধতি ও আর্থিক হিসাব',
        'payments.subtitle': 'আপনার ব্যবসা কীভাবে অর্থ গ্রহণ, পরিশোধ এবং যাচাই করবে তা কনফিগার করুন।',
        'payments.methods': 'পরিশোধের পদ্ধতি',
        'payments.accounts': 'অর্থ গ্রহণের হিসাব',
        'payments.new_method': 'নতুন পরিশোধ পদ্ধতি',
        'payments.new_account': 'নতুন আর্থিক হিসাব',
        'payments.audit_history': 'নিরীক্ষা ইতিহাস',
        'printing.title': 'প্রিন্ট ও চালান সেটিংস',
        'printing.subtitle': 'চালান, থার্মাল রসিদ, ব্যবসায়িক ব্র্যান্ডিং এবং প্রিন্টার কনফিগারেশন কাস্টমাইজ করুন।',
        'printing.live_preview': 'সরাসরি প্রিভিউ',
        'printing.paper_size': 'কাগজের আকার',
        'printing.printer_profiles': 'প্রিন্টার প্রোফাইল',
        'printing.templates': 'চালানের টেমপ্লেট',
        'printing.test_print': 'পরীক্ষামূলক প্রিন্ট',
        'backups.title': 'ব্যাকআপ ও পুনরুদ্ধার',
        'backups.subtitle': 'ব্যবসায়িক তথ্য সুরক্ষিত রাখুন, পুনরুদ্ধারযোগ্য ব্যাকআপ পরিচালনা করুন এবং প্রস্তুতি যাচাই করুন।',
        'backups.create': 'ব্যাকআপ তৈরি করুন',
        'backups.history': 'ব্যাকআপ ইতিহাস',
        'backups.schedules': 'ব্যাকআপ সময়সূচি',
        'backups.storage': 'সংরক্ষণের স্থান',
        'backups.recovery': 'পুনরুদ্ধার কেন্দ্র',
        'protection.title': 'নিরাপত্তা সুরক্ষা কেন্দ্র',
        'protection.subtitle': 'অ্যাপ্লিকেশন প্রবেশাধিকার নিয়ন্ত্রণ, ব্যবসায়িক বিচ্ছিন্নতা এবং তথ্য সুরক্ষা পর্যালোচনা করুন।',
        'protection.data_title': 'তথ্য সুরক্ষা',
        'protection.events_title': 'নিরাপত্তা কার্যক্রম',
        'protection.verified_controls': 'যাচাইকৃত নিয়ন্ত্রণ',
    },
};

const BENGALI_DIGITS: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
};

export function toBengaliDigits(input: string): string {
    return input.replace(/[0-9]/g, (d) => BENGALI_DIGITS[d] ?? d);
}

function formatSouthAsianInt(digits: string): string {
    if (digits.length <= 3) return digits;
    const lastThree = digits.slice(-3);
    const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return `${rest},${lastThree}`;
}

export function formatLocalizedNumber(
    value: number,
    prefs: Partial<LocalizationPreferences> = {},
    decimals = 2,
): string {
    const grouping = prefs.number_grouping ?? 'south_asian';
    const numeralStyle = prefs.numeral_style ?? 'latin';

    const negative = value < 0;
    const abs = Math.abs(value);
    const fixed = abs.toFixed(decimals);
    const [intPart, decPart] = fixed.split('.');

    const intFormatted =
        grouping === 'south_asian'
            ? formatSouthAsianInt(intPart)
            : Number(intPart).toLocaleString('en-US');

    let result = `${negative ? '-' : ''}${intFormatted}${decPart && decimals > 0 ? `.${decPart}` : ''}`;

    if (numeralStyle === 'bengali') {
        result = toBengaliDigits(result);
    }

    return result;
}

export function formatLocalizedCurrency(
    value: number,
    prefs: Partial<LocalizationPreferences> = {},
    decimals = 2,
): string {
    const formatted = formatLocalizedNumber(value, prefs, decimals);
    const display = prefs.currency_display ?? 'symbol_prefix';

    switch (display) {
        case 'code_prefix':
            return `BDT ${formatted}`;
        case 'symbol_suffix':
            return `${formatted} ৳`;
        default:
            return `৳ ${formatted}`;
    }
}

export function useLocalization() {
    const page = usePage<{ localization?: LocalizationPreferences }>();
    const prefs = page.props.localization ?? DEFAULT_PREFS;
    const locale: 'en' | 'bn' = prefs.locale === 'bn' ? 'bn' : 'en';

    const t = (key: string, fallback?: string): string => {
        return DICTIONARY[locale]?.[key] ?? DICTIONARY.en[key] ?? fallback ?? key;
    };

    const formatNumber = (value: number, decimals = 2) =>
        formatLocalizedNumber(value, prefs, decimals);

    const formatCurrency = (value: number, decimals = 2) =>
        formatLocalizedCurrency(value, prefs, decimals);

    return {
        locale,
        preferences: prefs,
        t,
        formatNumber,
        formatCurrency,
    };
}
