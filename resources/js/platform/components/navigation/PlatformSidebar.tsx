import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    PLATFORM_NAV_SECTIONS,
    formatRoleLabel,
    isParentActive,
    isSubItemActive,
    type NavParentItem,
} from '@/platform/config/navigation';
import { Link, router } from '@inertiajs/react';
import { ChevronDown, ChevronsUpDown, LogOut, Palette, ShieldCheck, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Props {
    admin: any;
    currentPath: string;
    collapsed: boolean;
    sidebarBackground: string;
    activeGradient: string;
    onNavigate?: () => void;
    isMobile?: boolean;
}

const SCROLL_STORAGE_KEY = 'saas_admin_sidebar_scroll_top';

function MarqueeText({ text }: { text: string }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLSpanElement>(null);
    const [overflow, setOverflow] = useState(0);

    useEffect(() => {
        const measure = () => {
            if (!containerRef.current || !textRef.current) return;
            const containerWidth = containerRef.current.getBoundingClientRect().width;
            const textWidth = textRef.current.getBoundingClientRect().width;
            const diff = Math.ceil(textWidth - containerWidth);
            setOverflow(diff > 4 ? diff : 0);
        };
        measure();
        const timer = setTimeout(measure, 150);
        const ro = new ResizeObserver(measure);
        if (containerRef.current) ro.observe(containerRef.current);
        return () => {
            clearTimeout(timer);
            ro.disconnect();
        };
    }, [text]);

    return (
        <div ref={containerRef} className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-left">
            <span
                ref={textRef}
                style={overflow > 0 ? ({ '--marquee-offset': `-${overflow}px` } as React.CSSProperties) : undefined}
                className={`inline-block whitespace-nowrap ${overflow > 0 ? 'sidebar-marquee-text' : ''}`}
            >
                {text}
            </span>
        </div>
    );
}

export default function PlatformSidebar({
    admin,
    currentPath,
    collapsed,
    sidebarBackground,
    activeGradient,
    onNavigate,
    isMobile = false,
}: Props) {
    const navRef = useRef<HTMLElement>(null);
    const permissions: string[] = admin?.permissions ?? [];
    const isSuper = admin?.role === 'super_admin';
    const can = (perm?: string) => !perm || isSuper || permissions.includes(perm);

    const activeParentId =
        PLATFORM_NAV_SECTIONS.flatMap((s) => s.items).find((item) => isParentActive(currentPath, item))?.id ?? null;

    const [expandedGroup, setExpandedGroup] = useState<string | null>(activeParentId);

    useEffect(() => {
        if (activeParentId) {
            setExpandedGroup(activeParentId);
        }
    }, [activeParentId]);

    // Preserve sidebar scroll position across Inertia navigations
    useEffect(() => {
        const el = navRef.current;
        if (!el) return;
        const saved = sessionStorage.getItem(SCROLL_STORAGE_KEY);
        if (saved) {
            el.scrollTop = Number(saved);
        }
        const onScroll = () => {
            sessionStorage.setItem(SCROLL_STORAGE_KEY, String(el.scrollTop));
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        return () => el.removeEventListener('scroll', onScroll);
    }, []);

    const toggleGroup = (id: string) => {
        setExpandedGroup((prev) => (prev === id ? null : id));
    };

    const renderParent = (item: NavParentItem) => {
        if (!can(item.permission)) return null;
        const visibleChildren = (item.children ?? []).filter((c) => can(c.permission));
        if (item.children && visibleChildren.length === 0) return null;

        const Icon = item.icon;
        const active = isParentActive(currentPath, item);
        const expanded = expandedGroup === item.id;

        // Direct link (e.g. Overview)
        if (item.href) {
            return (
                <Link
                    key={item.id}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    style={active ? { backgroundImage: activeGradient } : undefined}
                    className={`flex h-[44px] items-center gap-3 rounded-[10px] px-3 text-[14px] transition-all duration-150 ${
                        active
                            ? 'font-semibold text-white shadow-md'
                            : 'font-medium text-slate-200 hover:bg-white/[0.07] hover:text-white'
                    }`}
                >
                    <Icon className="h-[19px] w-[19px] shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </Link>
            );
        }

        // Collapsed icon-only mode -> Popover menu
        if (collapsed && !isMobile) {
            return (
                <DropdownMenu key={item.id}>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            title={item.label}
                            style={active ? { background: 'rgba(99,102,241,0.18)' } : undefined}
                            className={`flex h-[44px] w-full items-center justify-center rounded-[10px] transition-all duration-150 ${
                                active ? 'text-white' : 'text-slate-200 hover:bg-white/[0.07] hover:text-white'
                            }`}
                        >
                            <Icon className="h-[19px] w-[19px]" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        side="right"
                        align="start"
                        sideOffset={10}
                        className="w-60 rounded-xl border-[#263149] bg-[#121B30] p-1.5 text-slate-200"
                    >
                        <DropdownMenuLabel className="text-xs font-semibold text-white">{item.label}</DropdownMenuLabel>
                        <DropdownMenuSeparator className="bg-white/10" />
                        {visibleChildren.map((child) => {
                            const childActive = isSubItemActive(currentPath, child);
                            return (
                                <DropdownMenuItem key={child.id} asChild className="h-9 cursor-pointer rounded-lg">
                                    <Link
                                        href={child.href}
                                        style={childActive ? { backgroundImage: activeGradient } : undefined}
                                        className={childActive ? 'font-semibold text-white' : 'text-slate-300'}
                                    >
                                        {child.label}
                                    </Link>
                                </DropdownMenuItem>
                            );
                        })}
                    </DropdownMenuContent>
                </DropdownMenu>
            );
        }

        // Expanded collapsible accordion parent + indented submenu
        return (
            <div key={item.id} className="space-y-0.5">
                <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleGroup(item.id)}
                    style={active ? { background: 'rgba(99,102,241,0.14)' } : undefined}
                    className={`sidebar-marquee-trigger flex h-[44px] w-full items-center justify-between rounded-[10px] px-3 text-[14px] transition-all duration-150 ${
                        active
                            ? 'sidebar-marquee-active font-semibold text-white'
                            : 'font-medium text-slate-200 hover:bg-white/[0.07] hover:text-white'
                    }`}
                >
                    <span className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                        <Icon className="h-[19px] w-[19px] shrink-0" />
                        <MarqueeText text={item.label} />
                    </span>
                    <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
                            expanded ? 'rotate-180' : ''
                        }`}
                    />
                </button>

                {expanded && (
                    <div className="ml-5 space-y-0.5 border-l border-white/15 pl-3 py-1">
                        {visibleChildren.map((child) => {
                            const childActive = isSubItemActive(currentPath, child);
                            return (
                                <Link
                                    key={child.id}
                                    href={child.href}
                                    onClick={onNavigate}
                                    style={childActive ? { backgroundImage: activeGradient } : undefined}
                                    className={`sidebar-marquee-trigger flex h-[36px] items-center gap-2.5 rounded-[8px] px-2.5 text-[13px] transition-all duration-150 ${
                                        childActive
                                            ? 'sidebar-marquee-active font-semibold text-white shadow-sm'
                                            : 'font-normal text-slate-300 hover:bg-white/[0.07] hover:text-white'
                                    }`}
                                >
                                    <span
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                            childActive ? 'bg-white' : 'bg-slate-400/70'
                                        }`}
                                    />
                                    <MarqueeText text={child.label} />
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };

    const initials = (admin?.name ?? 'PA')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p: string) => p[0]?.toUpperCase())
        .join('');

    return (
        <div
            className="flex h-full flex-col overflow-hidden text-slate-200"
            style={{ background: sidebarBackground }}
        >
            <style>{`
                .platform-sidebar-scroll {
                    scrollbar-width: thin;
                    scrollbar-color: rgba(255,255,255,0.22) transparent;
                }
                .platform-sidebar-scroll::-webkit-scrollbar {
                    width: 5px;
                }
                .platform-sidebar-scroll::-webkit-scrollbar-track {
                    background: transparent;
                }
                .platform-sidebar-scroll::-webkit-scrollbar-thumb {
                    background: rgba(255,255,255,0.22);
                    border-radius: 999px;
                }
                .platform-sidebar-scroll::-webkit-scrollbar-thumb:hover {
                    background: rgba(255,255,255,0.40);
                }
                .sidebar-marquee-trigger:hover .sidebar-marquee-text,
                .sidebar-marquee-active .sidebar-marquee-text {
                    animation: sidebarMarquee 3.5s linear infinite;
                }
                @keyframes sidebarMarquee {
                    0%, 12% { transform: translateX(0); }
                    78%, 96% { transform: translateX(var(--marquee-offset, 0px)); }
                    100% { transform: translateX(0); }
                }
            `}</style>

            {/* Brand Header (76px) */}
            <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/10 px-4">
                <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundImage: activeGradient }}
                >
                    <ShieldCheck className="h-5 w-5" />
                </div>
                {(!collapsed || isMobile) && (
                    <div className="min-w-0">
                        <div className="truncate text-[16px] font-bold text-white">SaaS Platform</div>
                        <div className="truncate text-[11px] text-slate-300">Control Center</div>
                    </div>
                )}
            </div>

            {/* Scrollable Navigation */}
            <nav
                ref={navRef}
                className="platform-sidebar-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3 py-3 overscroll-contain"
            >
                {PLATFORM_NAV_SECTIONS.map((section) => (
                    <div key={section.id} className="space-y-1">
                        {(!collapsed || isMobile) && (
                            <div className="px-3 pt-1 pb-1 text-[10px] font-semibold tracking-[0.8px] text-slate-400">
                                {section.label}
                            </div>
                        )}
                        {section.items.map(renderParent)}
                    </div>
                ))}
            </nav>

            {/* Administrator Profile Footer (72px) */}
            {admin && (
                <div className="min-h-[72px] shrink-0 border-t border-white/10 p-3 flex items-center">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex w-full items-center justify-between gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-white/[0.07]"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                                        style={{ backgroundImage: activeGradient }}
                                    >
                                        {initials}
                                    </div>
                                    {(!collapsed || isMobile) && (
                                        <div className="min-w-0">
                                            <div className="truncate text-[13px] font-semibold text-white">
                                                {admin.name}
                                            </div>
                                            <div className="truncate text-[11px] text-slate-300">
                                                {formatRoleLabel(admin.role)}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                {(!collapsed || isMobile) && (
                                    <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            side="top"
                            align="start"
                            className="w-56 rounded-xl border-[#263149] bg-[#121B30] p-1.5 text-slate-200"
                        >
                            <DropdownMenuItem asChild className="h-9 cursor-pointer rounded-lg">
                                <Link href="/admin/administrators">
                                    <User className="mr-2 h-4 w-4" /> Administrators
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="h-9 cursor-pointer rounded-lg">
                                <Link href="/admin/settings/appearance">
                                    <Palette className="mr-2 h-4 w-4" /> Appearance
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-white/10" />
                            <DropdownMenuItem
                                className="h-9 cursor-pointer rounded-lg text-rose-400 focus:text-rose-400"
                                onClick={() => router.post('/admin/logout')}
                            >
                                <LogOut className="mr-2 h-4 w-4" /> Sign Out
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )}
        </div>
    );
}
