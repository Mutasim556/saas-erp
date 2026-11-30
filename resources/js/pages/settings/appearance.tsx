import { ThemeCard } from '@/components/appearance/theme-card';
import AppearanceTabs from '@/components/appearance-tabs';
import HeadingSmall from '@/components/heading-small';
import { Button } from '@/components/ui/button';
import { THEME_REGISTRY, TOPBAR_THEMES } from '@/config/themes';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Check, CheckCircle2, Link2, RotateCcw, Unlink } from 'lucide-react';
import { useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance settings',
        href: '/settings/appearance',
    },
];

export default function Appearance() {
    const {
        appearance,
        updateAppearance,
        themeColor,
        updateThemeColor,
        topbarTheme,
        updateTopbarTheme,
        topbarStyle,
        updateTopbarStyle,
        topbarColorMode,
        updateTopbarColorMode,
    } = useAppearance();
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    const handleSave = () => {
        setSaving(true);
        setSaved(false);
        router.patch(
            route('appearance.update'),
            {
                color_theme: themeColor,
                appearance_mode: appearance,
                topbar_theme: topbarTheme,
                topbar_style: topbarStyle,
                topbar_color_mode: topbarColorMode,
            },
            {
                preserveScroll: true,
                onSuccess: () => setSaved(true),
                onFinish: () => setSaving(false),
            },
        );
    };

    const handleReset = () => {
        updateThemeColor('emerald');
        updateAppearance('system');
        updateTopbarTheme('midnight');
        updateTopbarStyle('gradient');
        updateTopbarColorMode('independent');
        setSaved(false);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Appearance settings" />

            <SettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall
                        title="Appearance settings"
                        description="Customize your display mode, application theme, and independent topbar."
                    />

                    <div className="space-y-2">
                        <h3 className="text-sm font-medium">Display Mode</h3>
                        <AppearanceTabs />
                    </div>

                    <div className="space-y-3">
                        <h3 className="text-sm font-medium">Application Theme</h3>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {THEME_REGISTRY.map((theme) => (
                                <ThemeCard
                                    key={theme.id}
                                    theme={theme}
                                    selected={themeColor === theme.id}
                                    onSelect={(id) => {
                                        updateThemeColor(id);
                                        setSaved(false);
                                    }}
                                />
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-medium">Topbar Color</h3>
                            <div className="flex items-center gap-1 rounded-lg border border-border p-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        updateTopbarStyle('solid');
                                        setSaved(false);
                                    }}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                        topbarStyle === 'solid'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Solid
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        updateTopbarStyle('gradient');
                                        setSaved(false);
                                    }}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                        topbarStyle === 'gradient'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Gradient
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => {
                                    updateTopbarColorMode('match_sidebar');
                                    setSaved(false);
                                }}
                                aria-pressed={topbarColorMode === 'match_sidebar'}
                                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                                    topbarColorMode === 'match_sidebar'
                                        ? 'border-primary ring-2 ring-primary/30 bg-card'
                                        : 'border-border/70 bg-card hover:border-primary/40'
                                }`}
                            >
                                <Link2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                                <div>
                                    <div className="text-sm font-medium">Match Sidebar Theme</div>
                                    <div className="text-xs text-muted-foreground">Syncs automatically with sidebar</div>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    updateTopbarColorMode('independent');
                                    setSaved(false);
                                }}
                                aria-pressed={topbarColorMode === 'independent'}
                                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                                    topbarColorMode === 'independent'
                                        ? 'border-primary ring-2 ring-primary/30 bg-card'
                                        : 'border-border/70 bg-card hover:border-primary/40'
                                }`}
                            >
                                <Unlink className="size-4 shrink-0 text-primary" aria-hidden="true" />
                                <div>
                                    <div className="text-sm font-medium">Independent Topbar Color</div>
                                    <div className="text-xs text-muted-foreground">Choose any topbar palette</div>
                                </div>
                            </button>
                        </div>

                        {topbarColorMode === 'independent' && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                            {TOPBAR_THEMES.map((tb) => {
                                const isSelected = topbarTheme === tb.id;
                                return (
                                    <button
                                        key={tb.id}
                                        type="button"
                                        onClick={() => {
                                            updateTopbarTheme(tb.id);
                                            setSaved(false);
                                        }}
                                        aria-pressed={isSelected}
                                        className={`flex flex-col gap-2 rounded-lg border p-2.5 text-left transition-all duration-150 motion-reduce:transition-none ${
                                            isSelected
                                                ? 'border-primary ring-2 ring-primary/30 bg-card'
                                                : 'border-border/70 bg-card hover:border-primary/40'
                                        }`}
                                    >
                                        <div
                                            className="flex h-7 w-full items-center justify-between rounded-md border border-black/10 px-2 text-[10px] font-medium"
                                            style={{
                                                background:
                                                    topbarStyle === 'solid'
                                                        ? tb.start
                                                        : `linear-gradient(90deg, ${tb.start} 0%, ${tb.end} 100%)`,
                                                color: tb.foreground,
                                            }}
                                        >
                                            <span>Aa</span>
                                            {isSelected && <Check className="size-3" />}
                                        </div>
                                        <span className="truncate text-xs font-medium text-foreground">{tb.name}</span>
                                    </button>
                                );
                            })}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Button type="button" onClick={handleSave} disabled={saving}>
                            {saving ? 'Saving...' : 'Save Preferences'}
                        </Button>
                        <Button type="button" variant="outline" onClick={handleReset} className="gap-1.5">
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            Reset to Default
                        </Button>
                        {saved && (
                            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-4" aria-hidden="true" />
                                Preferences saved
                            </span>
                        )}
                    </div>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
