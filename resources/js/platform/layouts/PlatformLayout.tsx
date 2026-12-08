import { LanguageSwitcher } from '@/components/language-switcher';
import { NavigationSearch } from '@/components/navigation-search';
import { type NavSection } from '@/types/navigation';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import PlatformSidebar from '@/platform/components/navigation/PlatformSidebar';
import { PLATFORM_PALETTES, type PlatformPaletteKey, usePlatformTheme } from '@/platform/hooks/use-platform-theme';
import { Link, router } from '@inertiajs/react';
import {
    Activity,
    Building2,
    DollarSign,
    GitCompare,
    History,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    Package,
    Palette,
    PanelLeftClose,
    PanelLeftOpen,
    PlusCircle,
    RotateCcw,
    Search,
    Settings,
    ShieldCheck,
    Users,
    X,
} from 'lucide-react';
import { PropsWithChildren, useEffect, useState } from 'react';

interface PlatformAdminInfo {
    id: number;
    name: string;
    email: string;
    role: string;
}

interface Props extends PropsWithChildren {
    admin: PlatformAdminInfo | null;
    title?: string;
}

const NAV_GROUPS = [
    {
        label: 'WORKSPACE',
        items: [{ label: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard }],
    },
    {
        label: 'BUSINESS MANAGEMENT',
        items: [
            { label: 'Businesses', href: '/admin/businesses', icon: Building2 },
            { label: 'Register Business', href: '/admin/businesses/create', icon: PlusCircle },
            { label: 'Lifecycle History', href: '/admin/businesses/lifecycle-history', icon: History },
        ],
    },
    {
        label: 'SUBSCRIPTION MANAGEMENT',
        items: [
            { label: 'Subscription Packages', href: '/admin/packages', icon: Package },
            { label: 'Feature Catalog', href: '/admin/packages/features', icon: Layers },
            { label: 'Pricing Management', href: '/admin/packages/pricing', icon: DollarSign },
            { label: 'Compare Packages', href: '/admin/packages/compare', icon: GitCompare },
            { label: 'Package History', href: '/admin/packages/history', icon: History },
            { label: 'Package Settings', href: '/admin/packages/settings', icon: Settings },
        ],
    },
    {
        label: 'ADMINISTRATION',
        items: [
            { label: 'Administrators', href: '/admin/administrators', icon: Users },
            { label: 'Platform Activity', href: '/admin/activity', icon: Activity },
            { label: 'Cloudflare Firewall', href: '/admin/security/cloudflare', icon: ShieldCheck },
            { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
        ],
    },
];

const PLATFORM_NAV_SECTIONS: NavSection[] = NAV_GROUPS.map((group) => ({
    groups: [
        {
            title: group.label,
            items: group.items.map((item) => ({
                title: item.label,
                href: item.href,
                icon: item.icon,
            })),
        },
    ],
}));

const ACTIVE_NAV_GRADIENT = 'linear-gradient(135deg, #002B69 0%, #0a4291 100%)';

export default function PlatformLayout({ admin, title = 'Platform Overview', children }: Props) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [themeOpen, setThemeOpen] = useState(false);
    const [navQuery, setNavQuery] = useState('');
    const { prefs, setPrefs, paletteConfig, resetDefaults } = usePlatformTheme();
    const { appearance, updateAppearance } = useAppearance();
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

    useEffect(() => {
        const saved = localStorage.getItem('platform_sidebar_collapsed');
        if (saved === '1') setCollapsed(true);

        const prevHtmlOverflow = document.documentElement.style.overflow;
        const prevBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';

        return () => {
            document.documentElement.style.overflow = prevHtmlOverflow;
            document.body.style.overflow = prevBodyOverflow;
        };
    }, []);

    const toggleCollapse = () => {
        setCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('platform_sidebar_collapsed', next ? '1' : '0');
            return next;
        });
    };

    const allNavItems = NAV_GROUPS.flatMap((g) => g.items);
    const searchMatches = navQuery.trim()
        ? allNavItems.filter((i) => i.label.toLowerCase().includes(navQuery.trim().toLowerCase()))
        : [];

    return (
        <div className="flex h-dvh overflow-hidden bg-[#F5F7FB] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
            <style>{`
                @keyframes platformActiveShimmer {
                    0% { transform: translateX(-140%) skewX(-18deg); }
                    55%, 100% { transform: translateX(260%) skewX(-18deg); }
                }
            `}</style>
            {/* Desktop Sidebar */}
            <aside
                className={`hidden h-full shrink-0 transition-[width] duration-200 lg:block ${
                    collapsed ? 'w-[72px]' : 'w-[268px]'
                }`}
            >
                <PlatformSidebar
                    admin={admin}
                    currentPath={currentPath}
                    collapsed={collapsed}
                    sidebarBackground={prefs.sidebarStyle === 'gradient' ? paletteConfig.sidebar : paletteConfig.sidebarSolid}
                    activeGradient={paletteConfig.primary}
                />
            </aside>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
                    <aside className="relative z-10 w-[min(88vw,300px)] h-full">
                        <PlatformSidebar
                            admin={admin}
                            currentPath={currentPath}
                            collapsed={false}
                            isMobile
                            sidebarBackground={prefs.sidebarStyle === 'gradient' ? paletteConfig.sidebar : paletteConfig.sidebarSolid}
                            activeGradient={paletteConfig.primary}
                            onNavigate={() => setMobileOpen(false)}
                        />
                    </aside>
                </div>
            )}

            {/* Main Content */}
            <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-[#111827] lg:px-6">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="rounded-lg p-1.5 hover:bg-muted lg:hidden"
                            aria-label="Open menu"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={toggleCollapse}
                            className="hidden rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:inline-flex"
                            aria-label="Toggle sidebar"
                        >
                            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                        </button>
                        <span className="rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            Platform Admin
                        </span>
                        <span className="hidden text-sm font-medium text-muted-foreground sm:inline">{title}</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <NavigationSearch sections={PLATFORM_NAV_SECTIONS} />
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setThemeOpen(true)}
                            aria-label="Customize theme"
                            className="h-8 gap-1.5 px-2 text-xs"
                        >
                            <Palette className="h-4 w-4" />
                            <span className="hidden sm:inline">Theme</span>
                        </Button>
                        <LanguageSwitcher />
                    </div>
                </header>

                <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
                    <div className="mx-auto w-full max-w-[1600px]">{children}</div>
                </main>
            </div>

            {/* Theme Customizer Drawer */}
            {themeOpen && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="fixed inset-0 bg-black/40" onClick={() => setThemeOpen(false)} />
                    <div className="relative z-10 flex h-full w-full max-w-[400px] flex-col bg-card shadow-2xl">
                        <div className="flex items-center justify-between border-b px-5 py-4">
                            <div>
                                <h3 className="text-sm font-semibold">Platform Theme Customizer</h3>
                                <p className="text-xs text-muted-foreground">Independent from Grocery tenant themes</p>
                            </div>
                            <button type="button" onClick={() => setThemeOpen(false)} className="rounded-lg p-1 hover:bg-muted">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
                            <div className="space-y-2">
                                <div className="font-semibold">Color Mode</div>
                                <div className="grid grid-cols-3 gap-2">
                                    {(['light', 'dark', 'system'] as const).map((mode) => (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => updateAppearance(mode)}
                                            className={`rounded-lg border p-2 capitalize ${
                                                appearance === mode ? 'border-indigo-600 bg-indigo-500/10 font-medium' : 'border-border'
                                            }`}
                                        >
                                            {mode}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="font-semibold">Theme Palette</div>
                                <div className="grid grid-cols-2 gap-2">
                                    {(Object.keys(PLATFORM_PALETTES) as PlatformPaletteKey[]).map((key) => {
                                        const p = PLATFORM_PALETTES[key];
                                        const active = prefs.palette === key;
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setPrefs((prev) => ({ ...prev, palette: key }))}
                                                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition ${
                                                    active ? 'border-indigo-600 bg-indigo-500/10' : 'border-border hover:bg-muted/50'
                                                }`}
                                            >
                                                <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: p.primary }} />
                                                <span className="font-medium">{p.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="font-semibold">Sidebar Appearance</div>
                                <div className="grid grid-cols-2 gap-2">
                                    {(['gradient', 'solid'] as const).map((style) => (
                                        <button
                                            key={style}
                                            type="button"
                                            onClick={() => setPrefs((prev) => ({ ...prev, sidebarStyle: style }))}
                                            className={`rounded-lg border p-2.5 capitalize ${
                                                prefs.sidebarStyle === style ? 'border-indigo-600 bg-indigo-500/10 font-medium' : 'border-border'
                                            }`}
                                        >
                                            {style}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between font-semibold">
                                    <span>Animation Speed</span>
                                    <span>{prefs.animationSpeed}ms</span>
                                </div>
                                <input
                                    type="range"
                                    min={300}
                                    max={1200}
                                    step={100}
                                    value={prefs.animationSpeed}
                                    onChange={(e) => setPrefs((prev) => ({ ...prev, animationSpeed: Number(e.target.value) }))}
                                    className="w-full"
                                />
                            </div>
                        </div>
                        <div className="flex items-center justify-between border-t px-5 py-3">
                            <Button type="button" variant="outline" size="sm" onClick={resetDefaults}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Restore Defaults
                            </Button>
                            <Button type="button" size="sm" onClick={() => setThemeOpen(false)}>
                                Done
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
