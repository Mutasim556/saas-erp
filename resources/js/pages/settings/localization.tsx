import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    formatLocalizedCurrency,
    formatLocalizedNumber,
    LocalizationPreferences,
    useLocalization,
} from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { CalendarClock, Check, Globe, Languages, Printer, Wallet } from 'lucide-react';
import { FormEvent } from 'react';

interface Props {
    preferences: LocalizationPreferences;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Settings', href: '/settings/profile' },
    { title: 'Language & Region', href: '/settings/localization' },
];

export default function LocalizationSettings({ preferences }: Props) {
    const { t } = useLocalization();
    const { data, setData, put, processing, recentlySuccessful } = useForm({
        locale: preferences.locale ?? 'en',
        numeral_style: preferences.numeral_style ?? 'latin',
        number_grouping: preferences.number_grouping ?? 'south_asian',
        currency_display: preferences.currency_display ?? 'symbol_prefix',
        document_language: preferences.document_language ?? 'inherit',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/localization', {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('settings.localization.title')} />
            <SettingsLayout>
                <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                    <div className="space-y-6 xl:col-span-2">
                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <div className="flex items-center gap-2.5">
                                    <Languages className="h-5 w-5 text-primary" />
                                    <div>
                                        <CardTitle>{t('settings.localization.language_section')}</CardTitle>
                                        <CardDescription>{t('settings.localization.subtitle')}</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {[
                                    { code: 'en' as const, title: 'English', subtitle: 'Default ERP interface (EN)' },
                                    { code: 'bn' as const, title: 'বাংলা', subtitle: 'Bangla interface (BN)' },
                                ].map((lang) => {
                                    const active = data.locale === lang.code;
                                    return (
                                        <button
                                            key={lang.code}
                                            type="button"
                                            onClick={() => setData('locale', lang.code)}
                                            className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                                                active
                                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                    : 'border-border hover:bg-muted/50'
                                            }`}
                                        >
                                            <div>
                                                <div className="font-semibold">{lang.title}</div>
                                                <div className="text-xs text-muted-foreground">{lang.subtitle}</div>
                                            </div>
                                            {active && <Check className="h-4 w-4 text-primary" />}
                                        </button>
                                    );
                                })}
                            </CardContent>
                        </Card>

                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <div className="flex items-center gap-2.5">
                                    <Globe className="h-5 w-5 text-primary" />
                                    <div>
                                        <CardTitle>{t('settings.localization.numeral_section')} & {t('settings.localization.grouping_section')}</CardTitle>
                                        <CardDescription>Choose digit script and thousand/lakh-crore grouping.</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div>
                                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        {t('settings.localization.numeral_section')}
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {[
                                            { value: 'latin' as const, label: 'Latin Digits (0-9)', example: '1,25,450.00' },
                                            { value: 'bengali' as const, label: 'Bengali Digits (০-৯)', example: '১,২৫,৪৫০.০০' },
                                        ].map((item) => (
                                            <button
                                                key={item.value}
                                                type="button"
                                                onClick={() => setData('numeral_style', item.value)}
                                                className={`rounded-xl border p-3.5 text-left transition ${
                                                    data.numeral_style === item.value
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'border-border hover:bg-muted/50'
                                                }`}
                                            >
                                                <div className="text-sm font-medium">{item.label}</div>
                                                <div className="mt-1 text-xs text-muted-foreground">{item.example}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        {t('settings.localization.grouping_section')}
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {[
                                            { value: 'south_asian' as const, label: 'South Asian (Lakh / Crore)', example: '12,34,567.89' },
                                            { value: 'international' as const, label: 'International (Million / Billion)', example: '1,234,567.89' },
                                        ].map((item) => (
                                            <button
                                                key={item.value}
                                                type="button"
                                                onClick={() => setData('number_grouping', item.value)}
                                                className={`rounded-xl border p-3.5 text-left transition ${
                                                    data.number_grouping === item.value
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'border-border hover:bg-muted/50'
                                                }`}
                                            >
                                                <div className="text-sm font-medium">{item.label}</div>
                                                <div className="mt-1 text-xs text-muted-foreground">{item.example}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <div className="flex items-center gap-2.5">
                                    <Wallet className="h-5 w-5 text-primary" />
                                    <div>
                                        <CardTitle>{t('settings.localization.currency_section')}</CardTitle>
                                        <CardDescription>Control how Bangladeshi Taka (৳) amounts appear across reports and POS.</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                {[
                                    { value: 'symbol_prefix' as const, label: 'Symbol Prefix', example: '৳ 1,25,450.00' },
                                    { value: 'code_prefix' as const, label: 'Code Prefix', example: 'BDT 1,25,450.00' },
                                    { value: 'symbol_suffix' as const, label: 'Symbol Suffix', example: '1,25,450.00 ৳' },
                                ].map((item) => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => setData('currency_display', item.value)}
                                        className={`rounded-xl border p-3.5 text-left transition ${
                                            data.currency_display === item.value
                                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                : 'border-border hover:bg-muted/50'
                                        }`}
                                    >
                                        <div className="text-sm font-medium">{item.label}</div>
                                        <div className="mt-1 text-xs text-muted-foreground">{item.example}</div>
                                    </button>
                                ))}
                            </CardContent>
                        </Card>

                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <div className="flex items-center gap-2.5">
                                    <Printer className="h-5 w-5 text-primary" />
                                    <div>
                                        <CardTitle>{t('settings.localization.document_section')}</CardTitle>
                                        <CardDescription>Language used on printed invoices, receipts, and PDF exports.</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {[
                                    { value: 'inherit' as const, label: 'Match UI' },
                                    { value: 'en' as const, label: 'English' },
                                    { value: 'bn' as const, label: 'বাংলা' },
                                    { value: 'bilingual' as const, label: 'Bilingual' },
                                ].map((item) => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => setData('document_language', item.value)}
                                        className={`rounded-xl border p-3 text-center text-sm font-medium transition ${
                                            data.document_language === item.value
                                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                : 'border-border hover:bg-muted/50'
                                        }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </CardContent>
                        </Card>

                        <Card className="rounded-[14px]">
                            <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
                                <div className="flex items-center gap-3">
                                    <CalendarClock className="h-5 w-5 text-muted-foreground" />
                                    <div>
                                        <div className="text-sm font-medium">{t('settings.localization.datetime_section')}</div>
                                        <div className="text-xs text-muted-foreground">{t('settings.localization.datetime_note')}</div>
                                    </div>
                                </div>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/settings/date-time">{t('settings.localization.datetime_link')}</Link>
                                </Button>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-4">
                        <Card className="sticky top-6 rounded-[14px]">
                            <CardHeader>
                                <CardTitle className="text-base">{t('settings.localization.live_preview')}</CardTitle>
                                <CardDescription>Real-time preview of your selected format.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2 rounded-xl bg-muted/50 p-4 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Language</span>
                                        <span className="font-medium">{data.locale === 'bn' ? 'বাংলা (bn)' : 'English (en)'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Number</span>
                                        <span className="font-mono font-semibold">
                                            {formatLocalizedNumber(1234567.89, data)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Currency</span>
                                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                            {formatLocalizedCurrency(125450.5, data)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Documents</span>
                                        <span className="font-medium capitalize">{data.document_language}</span>
                                    </div>
                                </div>

                                <Button type="submit" className="w-full" disabled={processing}>
                                    {t('settings.localization.save')}
                                </Button>

                                {recentlySuccessful && (
                                    <p className="text-center text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                        {t('settings.localization.saved')}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </form>
            </SettingsLayout>
        </AppLayout>
    );
}
