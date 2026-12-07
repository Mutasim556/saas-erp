import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    Activity,
    Bell,
    Building2,
    CalendarClock,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Globe,
    History,
    LayoutDashboard,
    Lock,
    Mail,
    Palette,
    RefreshCw,
    RotateCcw,
    Save,
    Search,
    Server,
    Settings as SettingsIcon,
    Shield,
    Sparkles,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

type SectionKey =
    | 'general'
    | 'branding'
    | 'appearance'
    | 'localization'
    | 'date-time'
    | 'notifications'
    | 'email'
    | 'security'
    | 'onboarding'
    | 'dashboard'
    | 'system'
    | 'audit-history';

interface Props {
    admin: any;
    activeSection: string;
    settings: Record<string, any>;
    summaryCards: {
        platform_name: string;
        default_language: string;
        timezone: string;
        last_change: string | null;
    };
    mailInfo: {
        mailer: string;
        from_address: string;
        from_name: string;
        environment_managed: boolean;
    };
    systemInfo: {
        laravel_version: string;
        php_version: string;
        database_status: string;
        cache_status: string;
        storage_status: string;
        modules: Array<{ name: string; enabled: boolean }>;
        checked_at: string;
    };
    auditHistory: Array<{
        id: number;
        action: string;
        resource_id: string | null;
        details: string | null;
        result: string | null;
        created_at: string;
        actor_name: string | null;
    }>;
}

const PALETTES = [
    { key: 'emerald', label: 'Emerald', sidebar: 'from-[#022C22] to-[#064E3B]', primary: 'from-[#047857] to-[#10B981]', accent: '#34D399' },
    { key: 'indigo', label: 'Indigo', sidebar: 'from-[#111827] to-[#312E81]', primary: 'from-[#4338CA] to-[#6366F1]', accent: '#818CF8' },
    { key: 'ocean', label: 'Ocean', sidebar: 'from-[#082F49] to-[#0C4A6E]', primary: 'from-[#0369A1] to-[#0EA5E9]', accent: '#38BDF8' },
    { key: 'violet', label: 'Violet', sidebar: 'from-[#1E103D] to-[#4C1D95]', primary: 'from-[#6D28D9] to-[#8B5CF6]', accent: '#C084FC' },
    { key: 'teal', label: 'Teal', sidebar: 'from-[#042F2E] to-[#134E4A]', primary: 'from-[#0F766E] to-[#14B8A6]', accent: '#2DD4BF' },
    { key: 'rose', label: 'Rose', sidebar: 'from-[#3B0A20] to-[#881337]', primary: 'from-[#BE123C] to-[#E11D48]', accent: '#FB7185' },
    { key: 'midnight', label: 'Midnight', sidebar: 'from-[#020617] to-[#1E293B]', primary: 'from-[#334155] to-[#475569]', accent: '#94A3B8' },
];

const NAV_GROUPS: Array<{
    label: string;
    items: Array<{ key: SectionKey; label: string; icon: any }>;
}> = [
    {
        label: 'PLATFORM',
        items: [
            { key: 'general', label: 'General Settings', icon: SettingsIcon },
            { key: 'branding', label: 'Branding & Identity', icon: Sparkles },
            { key: 'appearance', label: 'Appearance & Themes', icon: Palette },
        ],
    },
    {
        label: 'REGIONAL',
        items: [
            { key: 'localization', label: 'Language & Localization', icon: Globe },
            { key: 'date-time', label: 'Date & Time', icon: CalendarClock },
        ],
    },
    {
        label: 'COMMUNICATION',
        items: [
            { key: 'notifications', label: 'Notifications', icon: Bell },
            { key: 'email', label: 'Email Configuration', icon: Mail },
        ],
    },
    {
        label: 'ADMINISTRATION',
        items: [
            { key: 'security', label: 'Security & Access', icon: Shield },
            { key: 'onboarding', label: 'Business Onboarding', icon: Building2 },
            { key: 'dashboard', label: 'Dashboard Preferences', icon: LayoutDashboard },
        ],
    },
    {
        label: 'SYSTEM',
        items: [
            { key: 'system', label: 'System Information', icon: Server },
            { key: 'audit-history', label: 'Settings Audit History', icon: History },
        ],
    },
];

export default function PlatformSettings({
    admin,
    activeSection,
    settings,
    summaryCards,
    mailInfo,
    systemInfo,
    auditHistory,
}: Props) {
    const [section, setSection] = useState<SectionKey>((activeSection as SectionKey) || 'general');
    const [navSearch, setNavSearch] = useState('');
    const navScrollRef = useRef<HTMLDivElement>(null);
    const [draft, setDraft] = useState<Record<string, any>>(settings);
    const [saving, setSaving] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [testEmailRecipient, setTestEmailRecipient] = useState(admin?.email ?? '');

    const dataKey = section === 'date-time' ? 'date_time' : section;
    const isEditable = !['email', 'system', 'audit-history'].includes(section);

    const currentData = draft[dataKey] ?? {};
    const savedData = settings[dataKey] ?? {};
    const hasChanges = isEditable && JSON.stringify(currentData) !== JSON.stringify(savedData);

    const updateField = (field: string, value: any) => {
        setDraft((prev) => ({
            ...prev,
            [dataKey]: {
                ...(prev[dataKey] ?? {}),
                [field]: value,
            },
        }));
    };

    const handleSave = () => {
        if (!isEditable) return;
        setSaving(true);
        setStatusMsg(null);
        router.put(`/admin/settings/${section}`, currentData, {
            preserveScroll: true,
            onSuccess: () => {
                setStatusMsg({ type: 'success', text: 'Settings saved and applied.' });
            },
            onError: (errors) => {
                const first = Object.values(errors)[0];
                setStatusMsg({
                    type: 'error',
                    text: typeof first === 'string' ? first : 'Failed to save settings.',
                });
            },
            onFinish: () => setSaving(false),
        });
    };

    const handleRestoreDefaults = () => {
        if (!isEditable) return;
        setSaving(true);
        router.post(`/admin/settings/${section}/restore`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                setStatusMsg({ type: 'success', text: 'Section restored to defaults.' });
            },
            onFinish: () => setSaving(false),
        });
    };

    const handleSendTestEmail = () => {
        setSaving(true);
        setStatusMsg(null);
        router.post(
            '/admin/settings/email/test',
            { recipient: testEmailRecipient },
            {
                preserveScroll: true,
                onSuccess: () => setStatusMsg({ type: 'success', text: 'Test email dispatched to mail transport.' }),
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    setStatusMsg({ type: 'error', text: typeof first === 'string' ? first : 'Test email failed.' });
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const selectedPalette = useMemo(
        () => PALETTES.find((p) => p.key === (draft.appearance?.palette ?? 'indigo')) ?? PALETTES[1],
        [draft.appearance?.palette]
    );

    const filteredNavGroups = useMemo(() => {
        if (!navSearch.trim()) return NAV_GROUPS;
        const q = navSearch.toLowerCase();
        return NAV_GROUPS.map((g) => ({
            ...g,
            items: g.items.filter((i) => i.label.toLowerCase().includes(q)),
        })).filter((g) => g.items.length > 0);
    }, [navSearch]);

    const formatPreviewDate = () => {
        const dt = draft.date_time ?? {};
        const dateStr =
            dt.date_format === 'YYYY-MM-DD'
                ? '2026-12-07'
                : dt.date_format === 'DD/MM/YYYY'
                  ? '07/12/2026'
                  : dt.date_format === 'MM/DD/YYYY'
                    ? '12/07/2026'
                    : '07-DEC-2026';
        if (dt.display_mode === 'date_only') return dateStr;
        const timeStr = dt.time_format === '24h' ? '10:30' : '10:30 AM';
        const sep = dt.separator === 'pipe' ? ' | ' : dt.separator === 'comma' ? ', ' : ' ';
        return `${dateStr}${sep}${timeStr}`;
    };

    return (
        <PlatformLayout admin={admin} title="Platform Settings Center">
            <Head title="Platform Settings Center" />

            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="mx-auto max-w-[1600px] space-y-6"
            >
                {/* Premium Header */}
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                <SettingsIcon className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Platform Configuration
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Platform Settings Center
                                </h1>
                                <p className="text-sm text-indigo-100">
                                    Configure platform identity, appearance, localization, security and administrative preferences.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="secondary" size="sm" onClick={() => setSection('audit-history')}>
                                <History className="mr-1.5 h-4 w-4" /> View Settings History
                            </Button>
                            <RefreshButton />
                        </div>
                    </div>
                </div>

                {/* 4 Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl bg-gradient-to-br from-[#1E1B4B] to-[#4338CA] p-4 text-white shadow-md">
                        <div className="text-xs text-white/80">Platform Identity</div>
                        <div className="mt-1.5 truncate text-lg font-bold">{summaryCards.platform_name}</div>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-[#082F49] to-[#0369A1] p-4 text-white shadow-md">
                        <div className="text-xs text-white/80">Default Language</div>
                        <div className="mt-1.5 text-lg font-bold">{summaryCards.default_language}</div>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-[#022C22] to-[#047857] p-4 text-white shadow-md">
                        <div className="text-xs text-white/80">Platform Timezone</div>
                        <div className="mt-1.5 text-lg font-bold">{summaryCards.timezone}</div>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-[#2E1065] to-[#7C3AED] p-4 text-white shadow-md">
                        <div className="text-xs text-white/80">Last Configuration Change</div>
                        <div className="mt-1.5 text-sm font-semibold">
                            {summaryCards.last_change
                                ? new Date(summaryCards.last_change).toLocaleString()
                                : 'Not Recorded'}
                        </div>
                    </div>
                </div>

                {statusMsg && (
                    <div
                        className={`rounded-xl border px-4 py-3 text-sm ${
                            statusMsg.type === 'success'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        }`}
                    >
                        {statusMsg.text}
                    </div>
                )}

                {/* Main Settings Shell — Single-Line Inline Navigation */}
                <div className="space-y-5">
                    <div className="rounded-2xl border bg-card p-2.5">
                        <div className="flex items-center gap-2">
                            <div className="relative w-44 shrink-0 sm:w-52">
                                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    placeholder="Search settings..."
                                    value={navSearch}
                                    onChange={(e) => setNavSearch(e.target.value)}
                                    className="h-9 pl-8 text-xs"
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-9 w-9 shrink-0"
                                aria-label="Previous settings categories"
                                onClick={() => navScrollRef.current?.scrollBy({ left: -260, behavior: 'smooth' })}
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <div
                                ref={navScrollRef}
                                className="flex flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto scroll-smooth py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                            >
                                {filteredNavGroups.flatMap((group) =>
                                    group.items.map((item) => {
                                        const Icon = item.icon;
                                        const active = section === item.key;
                                        return (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => {
                                                    setSection(item.key);
                                                    setStatusMsg(null);
                                                }}
                                                className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition ${
                                                    active
                                                        ? 'bg-indigo-600 text-white shadow-sm'
                                                        : 'bg-muted/40 text-muted-foreground hover:bg-muted/80 hover:text-foreground'
                                                }`}
                                            >
                                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                                <span>{item.label}</span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-9 w-9 shrink-0"
                                aria-label="Next settings categories"
                                onClick={() => navScrollRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>

                    {/* Configuration Workspace */}
                    <div className="space-y-4 min-w-0">
                        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                            <div className="rounded-2xl border bg-card p-6 xl:col-span-8 space-y-5">
                                {section === 'general' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Platform Name (English) *</Label>
                                            <Input
                                                value={currentData.platform_name ?? ''}
                                                onChange={(e) => updateField('platform_name', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Platform Name (Bangla)</Label>
                                            <Input
                                                value={currentData.platform_name_bn ?? ''}
                                                onChange={(e) => updateField('platform_name_bn', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Short Application Name</Label>
                                            <Input
                                                value={currentData.short_name ?? ''}
                                                onChange={(e) => updateField('short_name', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Support Email *</Label>
                                            <Input
                                                type="email"
                                                value={currentData.support_email ?? ''}
                                                onChange={(e) => updateField('support_email', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Platform Tagline</Label>
                                            <Input
                                                value={currentData.tagline ?? ''}
                                                onChange={(e) => updateField('tagline', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Default Country</Label>
                                            <Input
                                                value={currentData.default_country ?? 'Bangladesh'}
                                                onChange={(e) => updateField('default_country', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Default Timezone</Label>
                                            <Input
                                                value={currentData.default_timezone ?? 'Asia/Dhaka'}
                                                onChange={(e) => updateField('default_timezone', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}

                                {section === 'branding' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Platform Display Name *</Label>
                                            <Input
                                                value={currentData.display_name ?? ''}
                                                onChange={(e) => updateField('display_name', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Login Page Headline</Label>
                                            <Input
                                                value={currentData.login_headline ?? ''}
                                                onChange={(e) => updateField('login_headline', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Login Page Description</Label>
                                            <Input
                                                value={currentData.login_description ?? ''}
                                                onChange={(e) => updateField('login_description', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Footer Branding</Label>
                                            <Input
                                                value={currentData.footer_branding ?? ''}
                                                onChange={(e) => updateField('footer_branding', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}

                                {section === 'appearance' && (
                                    <div className="space-y-5">
                                        <div className="space-y-2">
                                            <Label>Display Mode</Label>
                                            <div className="grid grid-cols-3 gap-2">
                                                {['light', 'dark', 'system'].map((m) => (
                                                    <button
                                                        key={m}
                                                        type="button"
                                                        onClick={() => updateField('mode', m)}
                                                        className={`h-10 rounded-lg border text-xs font-medium capitalize transition ${
                                                            currentData.mode === m
                                                                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                                                                : 'border-border hover:bg-muted/40'
                                                        }`}
                                                    >
                                                        {m}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Platform Theme Palette (7 Palettes)</Label>
                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                                {PALETTES.map((p) => (
                                                    <button
                                                        key={p.key}
                                                        type="button"
                                                        onClick={() => {
                                                            updateField('palette', p.key);
                                                            updateField('sidebar_palette', p.key);
                                                            if (currentData.topbar_match_sidebar) {
                                                                updateField('topbar_palette', p.key);
                                                            }
                                                        }}
                                                        className={`rounded-xl border p-2.5 text-left transition ${
                                                            currentData.palette === p.key
                                                                ? 'border-indigo-500 ring-1 ring-indigo-500'
                                                                : 'border-border hover:bg-muted/40'
                                                        }`}
                                                    >
                                                        <div className={`h-6 w-full rounded-md bg-gradient-to-r ${p.primary}`} />
                                                        <div className="mt-1.5 text-xs font-medium">{p.label}</div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label>Interface Density</Label>
                                                <select
                                                    value={currentData.density ?? 'comfortable'}
                                                    onChange={(e) => updateField('density', e.target.value)}
                                                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="compact">Compact</option>
                                                    <option value="comfortable">Comfortable</option>
                                                    <option value="spacious">Spacious</option>
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>KPI Card Appearance</Label>
                                                <select
                                                    value={currentData.kpi_appearance ?? 'colorful_gradient'}
                                                    onChange={(e) => updateField('kpi_appearance', e.target.value)}
                                                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="colorful_gradient">Colorful Gradient</option>
                                                    <option value="dark_gradient">Dark Gradient</option>
                                                    <option value="clean_accent">Clean Accent</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {section === 'localization' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Default Platform Language</Label>
                                            <select
                                                value={currentData.default_language ?? 'en'}
                                                onChange={(e) => updateField('default_language', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="en">English (en)</option>
                                                <option value="bn">বাংলা (bn)</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Numeral Format</Label>
                                            <select
                                                value={currentData.numeral_format ?? 'follow_language'}
                                                onChange={(e) => updateField('numeral_format', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="follow_language">Follow Selected Language</option>
                                                <option value="en">English Digits (0-9)</option>
                                                <option value="bn">Bangla Digits (০-৯)</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {section === 'date-time' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Display Mode</Label>
                                            <select
                                                value={currentData.display_mode ?? 'date_time'}
                                                onChange={(e) => updateField('display_mode', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="date_only">Date Only</option>
                                                <option value="date_time">Date with Time</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Date Format</Label>
                                            <select
                                                value={currentData.date_format ?? 'DD-MMM-YYYY'}
                                                onChange={(e) => updateField('date_format', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="DD-MMM-YYYY">DD-MMM-YYYY (24-NOV-2026)</option>
                                                <option value="DD/MM/YYYY">DD/MM/YYYY (24/11/2026)</option>
                                                <option value="MM/DD/YYYY">MM/DD/YYYY (11/24/2026)</option>
                                                <option value="YYYY-MM-DD">YYYY-MM-DD (2026-11-24)</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Time Format</Label>
                                            <select
                                                value={currentData.time_format ?? '12h'}
                                                onChange={(e) => updateField('time_format', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="12h">12-hour</option>
                                                <option value="24h">24-hour</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Timezone</Label>
                                            <Input
                                                value={currentData.timezone ?? 'Asia/Dhaka'}
                                                onChange={(e) => updateField('timezone', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}

                                {section === 'notifications' && (
                                    <div className="space-y-3 text-sm">
                                        {[
                                            { key: 'admin_invitations_email', label: 'Administrator Invitations (Email)' },
                                            { key: 'business_registration_in_app', label: 'Business Registration Alerts (In-App)' },
                                            { key: 'lifecycle_changes_in_app', label: 'Business Lifecycle Changes (In-App)' },
                                        ].map((item) => (
                                            <label key={item.key} className="flex items-center justify-between rounded-xl border p-3.5">
                                                <span>{item.label}</span>
                                                <input
                                                    type="checkbox"
                                                    checked={!!currentData[item.key]}
                                                    onChange={(e) => updateField(item.key, e.target.checked)}
                                                    className="h-4 w-4"
                                                />
                                            </label>
                                        ))}
                                        <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                                            <span className="flex items-center gap-2">
                                                <Lock className="h-4 w-4 text-amber-400" />
                                                Mandatory Security & Session Alerts
                                            </span>
                                            <Badge variant="secondary">Always Enabled</Badge>
                                        </div>
                                    </div>
                                )}

                                {section === 'email' && (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs rounded-xl border p-4 bg-muted/20">
                                            <div>
                                                <span className="text-muted-foreground">Mail Transport:</span>{' '}
                                                <span className="font-semibold uppercase">{mailInfo.mailer}</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground">From Address:</span>{' '}
                                                <span className="font-semibold">{mailInfo.from_address}</span>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-end gap-2">
                                            <div className="flex-1 space-y-1.5">
                                                <Label>Test Email Recipient</Label>
                                                <Input
                                                    type="email"
                                                    value={testEmailRecipient}
                                                    onChange={(e) => setTestEmailRecipient(e.target.value)}
                                                    className="h-11"
                                                />
                                            </div>
                                            <Button type="button" disabled={saving} onClick={handleSendTestEmail}>
                                                Send Test Email
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                {section === 'security' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Session Inactivity Timeout (minutes)</Label>
                                            <Input
                                                type="number"
                                                value={currentData.session_inactivity_timeout_minutes ?? 60}
                                                onChange={(e) => updateField('session_inactivity_timeout_minutes', Number(e.target.value))}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Invitation Expiry (hours)</Label>
                                            <Input
                                                type="number"
                                                value={currentData.invitation_expiry_hours ?? 48}
                                                onChange={(e) => updateField('invitation_expiry_hours', Number(e.target.value))}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Minimum Password Length</Label>
                                            <Input
                                                type="number"
                                                value={currentData.min_password_length ?? 8}
                                                onChange={(e) => updateField('min_password_length', Number(e.target.value))}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Auth Rate Limit (per minute)</Label>
                                            <Input
                                                type="number"
                                                value={currentData.auth_rate_limit_per_minute ?? 5}
                                                onChange={(e) => updateField('auth_rate_limit_per_minute', Number(e.target.value))}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}

                                {section === 'onboarding' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Default Initial Lifecycle Status</Label>
                                            <select
                                                value={currentData.default_lifecycle_status ?? 'pending'}
                                                onChange={(e) => updateField('default_lifecycle_status', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="pending">Pending</option>
                                                <option value="active">Active</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Default Business Language</Label>
                                            <select
                                                value={currentData.default_business_language ?? 'en'}
                                                onChange={(e) => updateField('default_business_language', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="en">English (en)</option>
                                                <option value="bn">বাংলা (bn)</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {section === 'dashboard' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Default Reporting Period</Label>
                                            <select
                                                value={currentData.default_period ?? '14d'}
                                                onChange={(e) => updateField('default_period', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="14d">Last 14 Days</option>
                                                <option value="30d">Last 30 Days</option>
                                                <option value="90d">Last 90 Days</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Default Chart Grouping</Label>
                                            <select
                                                value={currentData.default_chart_grouping ?? 'daily'}
                                                onChange={(e) => updateField('default_chart_grouping', e.target.value)}
                                                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="daily">Daily</option>
                                                <option value="weekly">Weekly</option>
                                                <option value="monthly">Monthly</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {section === 'system' && (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                                            <div className="rounded-xl border p-3.5">
                                                <div className="text-muted-foreground">Laravel</div>
                                                <div className="mt-1 font-semibold">{systemInfo.laravel_version}</div>
                                            </div>
                                            <div className="rounded-xl border p-3.5">
                                                <div className="text-muted-foreground">PHP</div>
                                                <div className="mt-1 font-semibold">{systemInfo.php_version}</div>
                                            </div>
                                            <div className="rounded-xl border p-3.5">
                                                <div className="text-muted-foreground">Database</div>
                                                <div className="mt-1 flex items-center gap-1.5 font-semibold text-emerald-400">
                                                    <CheckCircle2 className="h-3.5 w-3.5" /> {systemInfo.database_status}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="text-xs font-semibold text-muted-foreground">Registered Modules</div>
                                            <div className="flex flex-wrap gap-2">
                                                {systemInfo.modules.map((m) => (
                                                    <Badge key={m.name} variant={m.enabled ? 'default' : 'secondary'}>
                                                        {m.name}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {section === 'audit-history' && (
                                    <div className="space-y-2.5">
                                        {auditHistory.length === 0 ? (
                                            <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                                                No configuration audit events recorded yet.
                                            </div>
                                        ) : (
                                            auditHistory.map((log) => (
                                                <div key={log.id} className="rounded-xl border p-3 text-xs">
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-semibold flex items-center gap-1.5">
                                                            <Activity className="h-3.5 w-3.5 text-indigo-400" />
                                                            {log.action}
                                                        </span>
                                                        <span className="text-muted-foreground flex items-center gap-1">
                                                            <Clock className="h-3 w-3" />
                                                            {new Date(log.created_at).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="mt-1 text-muted-foreground">
                                                        {log.details} · By {log.actor_name || 'System'}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Sticky Contextual Live Preview */}
                            <div className="rounded-2xl border bg-card p-5 xl:col-span-4 lg:sticky lg:top-4 space-y-4">
                                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Live Contextual Preview
                                </div>

                                <div className="overflow-hidden rounded-xl border">
                                    <div className={`bg-gradient-to-r ${selectedPalette.primary} p-3 text-white`}>
                                        <div className="text-xs font-semibold">
                                            {draft.branding?.display_name || draft.general?.platform_name || 'SaaS ERP Platform'}
                                        </div>
                                        <div className="text-[11px] text-white/80">
                                            {draft.general?.tagline || 'Control Plane Preview'}
                                        </div>
                                    </div>
                                    <div className="p-3 space-y-2 text-xs bg-background">
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">Formatted Date</span>
                                            <span className="font-mono">{formatPreviewDate()}</span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">Active Palette</span>
                                            <Badge variant="secondary">{selectedPalette.label}</Badge>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">Language</span>
                                            <span className="uppercase font-medium">
                                                {draft.localization?.default_language ?? 'en'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Sticky Action Footer */}
                        {isEditable && (
                            <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-3.5 shadow-lg">
                                <div className="text-xs text-muted-foreground">
                                    {hasChanges ? (
                                        <span className="font-medium text-amber-400">Unsaved changes in {section}</span>
                                    ) : (
                                        <span>All changes saved</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={!hasChanges || saving}
                                        onClick={() => setDraft(settings)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={saving}
                                        onClick={handleRestoreDefaults}
                                    >
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Restore Defaults
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={!hasChanges || saving}
                                        onClick={handleSave}
                                    >
                                        <Save className="mr-1.5 h-3.5 w-3.5" />
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </PlatformLayout>
    );
}
