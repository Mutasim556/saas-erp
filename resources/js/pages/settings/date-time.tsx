import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DateTimePreferences, DEFAULT_DATE_TIME_PREFERENCES, formatDate, formatDateTime } from '@/lib/date-time';
import { cn } from '@/lib/utils';
import { Head, router } from '@inertiajs/react';
import { Building2, CalendarClock, CalendarDays, Check, CheckCircle2, Eye, Globe, Layers, Receipt, RotateCcw, Save, ShoppingCart, Truck, UserCheck, Wallet } from 'lucide-react';
import { useState } from 'react';

interface Props {
    preferences: DateTimePreferences;
    timezone: string;
}

const DATE_FORMAT_OPTIONS = [
    { value: 'DD-MMM-YYYY', label: 'DD-MMM-YYYY — 24-NOV-2026' },
    { value: 'DD-Mmm-YYYY', label: 'DD-Mmm-YYYY — 24-Nov-2026' },
    { value: 'DD-mmm-yyyy', label: 'DD-mmm-yyyy — 24-nov-2026' },
    { value: 'DD MMM YYYY', label: 'DD MMM YYYY — 24 NOV 2026' },
    { value: 'DD Mmm YYYY', label: 'DD Mmm YYYY — 24 Nov 2026' },
    { value: 'DD, Mmm YYYY', label: 'DD, Mmm YYYY — 24, Nov 2026' },
    { value: 'DD MMMM YYYY', label: 'DD MMMM YYYY — 24 November 2026' },
    { value: 'DD, MMMM YYYY', label: 'DD, MMMM YYYY — 24, November 2026' },
    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY — 24/11/2026' },
    { value: 'DD/MM/YY', label: 'DD/MM/YY — 24/11/26' },
    { value: 'DD-MM-YYYY', label: 'DD-MM-YYYY — 24-11-2026' },
    { value: 'DD-MM-YY', label: 'DD-MM-YY — 24-11-26' },
    { value: 'DD.MM.YYYY', label: 'DD.MM.YYYY — 24.11.2026' },
    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD — 2026-11-24' },
    { value: 'YYYY/MM/DD', label: 'YYYY/MM/DD — 2026/11/24' },
    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY — 11/24/2026' },
    { value: 'MM-DD-YYYY', label: 'MM-DD-YYYY — 11-24-2026' },
    { value: 'MMM DD, YYYY', label: 'MMM DD, YYYY — Nov 24, 2026' },
    { value: 'MMMM DD, YYYY', label: 'MMMM DD, YYYY — November 24, 2026' },
    { value: 'DDDD, DD MMMM YYYY', label: 'DDDD, DD MMMM YYYY — Tuesday, 24 November 2026' },
];

const TIME_FORMAT_OPTIONS = [
    { value: '12h', label: '12-hour — 03:45 PM' },
    { value: '12h_seconds', label: '12-hour with seconds — 03:45:28 PM' },
    { value: '12h_compact', label: '12-hour compact — 3:45 PM' },
    { value: '24h', label: '24-hour — 15:45' },
    { value: '24h_seconds', label: '24-hour with seconds — 15:45:28' },
    { value: '12h_lower', label: '12-hour lowercase — 03:45 pm' },
];

const SEPARATOR_OPTIONS = [
    { value: 'space', label: 'Space — 24-NOV-2026 03:45 PM' },
    { value: 'comma', label: 'Comma — 24-NOV-2026, 03:45 PM' },
    { value: 'pipe', label: 'Vertical Bar — 24-NOV-2026 | 03:45 PM' },
    { value: 'dash', label: 'Dash — 24-NOV-2026 - 03:45 PM' },
    { value: 'at', label: 'At — 24-NOV-2026 at 03:45 PM' },
    { value: 'newline', label: 'New Line (Date on line 1, Time on line 2)' },
];

const SAMPLE_TIMESTAMP = '2026-11-24T15:45:28+06:00';
const SAMPLE_DATE_ONLY = '2026-11-24';

export default function DateTimeSettingsPage({ preferences, timezone }: Props) {
    const [form, setForm] = useState<DateTimePreferences>(preferences);
    const [scope, setScope] = useState<'business' | 'personal'>('business');
    const [saving, setSaving] = useState(false);
    const [savedNotice, setSavedNotice] = useState(false);

    const hasChanges = JSON.stringify(form) !== JSON.stringify(preferences);

    const handleSave = () => {
        setSaving(true);
        setSavedNotice(false);
        router.patch(
            '/settings/date-time',
            { ...form, scope },
            {
                preserveScroll: true,
                onSuccess: () => setSavedNotice(true),
                onFinish: () => setSaving(false),
            },
        );
    };

    const handleRestoreDefaults = () => {
        setForm({ ...DEFAULT_DATE_TIME_PREFERENCES, timezone });
    };

    const previewItems = [
        { label: 'Sales Invoice', icon: ShoppingCart, value: formatDateTime(SAMPLE_TIMESTAMP, form) },
        { label: 'Purchase Invoice', icon: Truck, value: formatDateTime(SAMPLE_TIMESTAMP, form) },
        { label: 'Customer Collection', icon: Receipt, value: formatDateTime(SAMPLE_TIMESTAMP, form) },
        { label: 'Stock Movement', icon: Layers, value: formatDateTime(SAMPLE_TIMESTAMP, form) },
        { label: 'Cashbook Transaction', icon: Wallet, value: formatDateTime(SAMPLE_TIMESTAMP, form) },
        { label: 'Expiry Date — Always Date Only', icon: CalendarDays, value: formatDate(SAMPLE_DATE_ONLY, form), isDateOnly: true },
    ];

    return (
        <AppLayout breadcrumbs={[{ title: 'Settings', href: '/settings/profile' }, { title: 'Date & Time', href: '/settings/date-time' }]}>
            <Head title="Date & Time Preferences" />

            <SettingsLayout>
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold">Date & Time Preferences</h2>
                            <p className="text-sm text-muted-foreground">Choose how dates and times appear throughout your ERP.</p>
                        </div>
                        {savedNotice && (
                            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                                <CheckCircle2 className="h-4 w-4" />
                                Preferences saved
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        {/* Left 58% (7 cols): Configuration */}
                        <div className="space-y-5 xl:col-span-7">
                            <Card className="rounded-[14px]">
                                <CardHeader>
                                    <CardTitle className="text-base">Display Configuration</CardTitle>
                                    <CardDescription>Configure date, time, separator, and localization preferences.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-5">
                                    <div className="space-y-2">
                                        <Label>1. Date & Time Display</Label>
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <button
                                                type="button"
                                                onClick={() => setForm({ ...form, display_mode: 'date_only' })}
                                                className={cn(
                                                    'flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all',
                                                    form.display_mode === 'date_only'
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'hover:bg-muted/40',
                                                )}
                                            >
                                                <div className="flex w-full items-center justify-between">
                                                    <span className="flex items-center gap-2 font-medium">
                                                        <CalendarDays className="h-4 w-4 text-primary" />
                                                        Date Only
                                                    </span>
                                                    {form.display_mode === 'date_only' && <Check className="h-4 w-4 text-primary" />}
                                                </div>
                                                <div className="text-xs font-semibold tabular-nums text-foreground">24-NOV-2026</div>
                                                <div className="text-xs text-muted-foreground">Show only the date for ordinary displays.</div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setForm({ ...form, display_mode: 'date_time' })}
                                                className={cn(
                                                    'flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all',
                                                    form.display_mode === 'date_time'
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'hover:bg-muted/40',
                                                )}
                                            >
                                                <div className="flex w-full items-center justify-between">
                                                    <span className="flex items-center gap-2 font-medium">
                                                        <CalendarClock className="h-4 w-4 text-primary" />
                                                        Date with Time
                                                    </span>
                                                    {form.display_mode === 'date_time' && <Check className="h-4 w-4 text-primary" />}
                                                </div>
                                                <div className="text-xs font-semibold tabular-nums text-foreground">24-NOV-2026 03:45 PM</div>
                                                <div className="text-xs text-muted-foreground">Show dates together with their recorded time.</div>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>2. Date Format</Label>
                                        <Select value={form.date_format} onValueChange={(v) => setForm({ ...form, date_format: v })}>
                                            <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {DATE_FORMAT_OPTIONS.map((o) => (
                                                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {form.display_mode === 'date_time' && (
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="space-y-2">
                                                <Label>3. Time Format</Label>
                                                <Select value={form.time_format} onValueChange={(v) => setForm({ ...form, time_format: v })}>
                                                    <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        {TIME_FORMAT_OPTIONS.map((o) => (
                                                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label>4. Date & Time Separator</Label>
                                                <Select value={form.separator} onValueChange={(v: any) => setForm({ ...form, separator: v })}>
                                                    <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        {SEPARATOR_OPTIONS.map((o) => (
                                                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-3 border-t pt-4">
                                        <div className="text-sm font-semibold">Language & Numerals</div>
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="space-y-2">
                                                <Label>Month & Weekday Language</Label>
                                                <Select value={form.language} onValueChange={(v: any) => setForm({ ...form, language: v })}>
                                                    <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="app">Follow Application Language</SelectItem>
                                                        <SelectItem value="en">English</SelectItem>
                                                        <SelectItem value="bn">Bangla (বাংলা)</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Numeral Format</Label>
                                                <Select value={form.numerals} onValueChange={(v: any) => setForm({ ...form, numerals: v })}>
                                                    <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="en">English Digits (123)</SelectItem>
                                                        <SelectItem value="bn">Bangla Digits (১২৩)</SelectItem>
                                                        <SelectItem value="app">Follow Application Language</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Apply Preferences To */}
                            <Card className="rounded-[14px]">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base">Apply Preferences To</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() => setScope('business')}
                                        className={cn(
                                            'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all',
                                            scope === 'business' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/40',
                                        )}
                                    >
                                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div>
                                            <div className="font-medium">Entire Business — All Modules</div>
                                            <div className="text-xs text-muted-foreground">Set the default date appearance for this business.</div>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setScope('personal')}
                                        className={cn(
                                            'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all',
                                            scope === 'personal' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/40',
                                        )}
                                    >
                                        <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div>
                                            <div className="font-medium">My Personal Workspace</div>
                                            <div className="text-xs text-muted-foreground">Apply across all modules for your own account.</div>
                                        </div>
                                    </button>
                                </CardContent>
                            </Card>

                            {/* Business Timezone */}
                            <Card className="rounded-[14px]">
                                <CardContent className="flex items-center gap-3 p-4">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40">
                                        <Globe className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-semibold">Business Timezone: {timezone} (UTC+06:00)</div>
                                        <div className="text-xs text-muted-foreground">Display formatting does not change accounting dates or the business timezone.</div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Action Footer */}
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border bg-card p-4">
                                <Button type="button" variant="outline" onClick={handleRestoreDefaults}>
                                    <RotateCcw className="mr-1.5 h-4 w-4" />
                                    Restore Defaults
                                </Button>
                                <div className="flex items-center gap-2">
                                    {hasChanges && (
                                        <Button type="button" variant="ghost" onClick={() => setForm(preferences)}>
                                            Reset Unsaved Changes
                                        </Button>
                                    )}
                                    <Button type="button" disabled={saving} onClick={handleSave}>
                                        <Save className="mr-1.5 h-4 w-4" />
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Right 42% (5 cols): Live Format Preview */}
                        <div className="xl:col-span-5">
                            <Card className="rounded-[14px]">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Eye className="h-4 w-4 text-primary" />
                                        Live Format Preview
                                    </CardTitle>
                                    <CardDescription>See how your selected format will appear across the ERP.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-sky-600 p-5 text-white shadow-sm">
                                        <div className="text-xs font-medium opacity-85">Selected Date & Time Format</div>
                                        <div className="mt-1.5 whitespace-pre-line text-2xl font-bold tabular-nums">
                                            {formatDateTime(SAMPLE_TIMESTAMP, form)}
                                        </div>
                                        <div className="mt-1 text-xs opacity-75">{timezone} — Sample transaction</div>
                                    </div>

                                    <div className="space-y-2.5">
                                        {previewItems.map((item) => {
                                            const Icon = item.icon;
                                            return (
                                                <div key={item.label} className="rounded-xl border p-3">
                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                        <Icon className="h-3.5 w-3.5 text-primary" />
                                                        <span>{item.label}</span>
                                                    </div>
                                                    <div className={cn('mt-1 text-sm font-semibold tabular-nums', item.isDateOnly && 'text-emerald-600')}>
                                                        {item.value}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
