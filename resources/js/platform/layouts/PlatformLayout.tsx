import { LanguageSwitcher } from '@/components/language-switcher';
import { NavigationSearch } from '@/components/navigation-search';
import { type NavSection } from '@/types/navigation';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { PLATFORM_PALETTES, type PlatformPaletteKey, usePlatformTheme } from '@/platform/hooks/use-platform-theme';
import { Link, router } from '@inertiajs/react';
import {
    Activity,
    Building2,
    History,
    LayoutDashboard,
    LogOut,
    Menu,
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
        label: 'ADMINISTRATION',
        items: [
            { label: 'Administrators', href: '/admin/administrators', icon: Users },
            { label: 'Platform Activity', href: '/admin/activity', icon: Activity },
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
                className={`hidden h-full shrink-0 flex-col text-slate-200 transition-[width] duration-200 lg:flex ${
                    collapsed ? 'w-[72px]' : 'w-[248px]'
                }`}
                style={{ background: prefs.sidebarStyle === 'gradient' ? paletteConfig.sidebar : paletteConfig.sidebarSolid }}
            >
                <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 px-4">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        {!collapsed && (
                            <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-white">SaaS Platform</div>
                                <div className="truncate text-[11px] text-indigo-300">Control Center</div>
                            </div>
                        )}
                    </div>
                </div>

                <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
                    {NAV_GROUPS.map((group) => (
                        <div key={group.label} className="space-y-1">
                            {!collapsed && (
                                <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400">
                                    {group.label}
                                </div>
                            )}
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const active = currentPath === item.href;
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        title={collapsed ? item.label : undefined}
                                        style={
                                            active
                                                ? {
                                                      backgroundImage: ACTIVE_NAV_GRADIENT,
                                                  }
                                                : undefined
                                        }
                                        className={`relative flex h-[42px] items-center gap-3 overflow-hidden rounded-xl px-3 text-[13px] font-medium transition-all duration-200 ${
                                            active
                                                ? 'text-white shadow-[0_6px_20px_rgba(0,43,105,0.5)]'
                                                : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        {active && (
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-[platformActiveShimmer_6s_ease-in-out_infinite]"
                                            />
                                        )}
                                        <Icon className="relative z-10 h-[19px] w-[19px] shrink-0" />
                                        {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                {admin && (
                    <div className="shrink-0 border-t border-white/10 p-3">
                        {!collapsed && (
                            <div className="mb-2 px-2">
                                <div className="truncate text-xs font-semibold text-white">{admin.name}</div>
                                <div className="truncate text-[11px] text-indigo-300">{admin.role}</div>
                            </div>
                        )}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => router.post('/admin/logout')}
                            title={collapsed ? 'Sign Out' : undefined}
                            className="w-full justify-start gap-2.5 text-slate-200 hover:bg-white/10 hover:text-white"
                        >
                            <LogOut className="h-4 w-4 shrink-0" />
                            {!collapsed && <span>Sign Out</span>}
                        </Button>
                    </div>
                )}
            </aside>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
                    <aside
                        className="relative z-10 flex w-64 flex-col text-slate-200"
                        style={{ background: 'linear-gradient(180deg, #101828 0%, #202447 100%)' }}
                    >
                        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                            <span className="text-sm font-semibold text-white">SaaS Platform</span>
                            <button type="button" onClick={() => setMobileOpen(false)}>
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
                            {NAV_GROUPS.map((group) => (
                                <div key={group.label} className="space-y-1">
                                    <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400">
                                        {group.label}
                                    </div>
                                    {group.items.map((item) => {
                                        const Icon = item.icon;
                                        const active = currentPath === item.href;
                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                onClick={() => setMobileOpen(false)}
                                                style={
                                                    active
                                                        ? {
                                                              backgroundImage: ACTIVE_NAV_GRADIENT,
                                                          }
                                                        : undefined
                                                }
                                                className={`relative flex h-[42px] items-center gap-3 overflow-hidden rounded-xl px-3 text-[13px] font-medium transition-all duration-200 ${
                                                    active
                                                        ? 'text-white shadow-[0_6px_20px_rgba(0,43,105,0.5)]'
                                                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                                }`}
                                            >
                                                {active && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-[platformActiveShimmer_6s_ease-in-out_infinite]"
                                                    />
                                                )}
                                                <Icon className="relative z-10 h-[19px] w-[19px]" />
                                                <span className="relative z-10">{item.label}</span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            ))}
                        </nav>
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
