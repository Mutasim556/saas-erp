import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import { type NavItem as CoreNavItem } from '@/types';
import { type ModuleShellConfig, type NavGroup, type NavItem } from '@/types/navigation';
import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import AppLogo from './app-logo';

const SIDEBAR_SCROLL_KEY = 'erp_sidebar_scroll_top';
let lastSidebarScrollTop: number | null = null;

const coreNavItems: CoreNavItem[] = [
    {
        title: 'Dashboard',
        url: '/dashboard',
        icon: LayoutGrid,
    },
];

function normalizePath(url: string): string {
    return url.split('?')[0].replace(/\/+$/, '') || '/';
}

function isRouteMatch(currentPath: string, href?: string | null): boolean {
    if (!href) return false;
    const target = normalizePath(href);
    if (target === '/' || target === '/dashboard' || target === '/grocery') {
        return currentPath === target;
    }
    return currentPath === target || currentPath.startsWith(`${target}/`);
}

function SidebarNavItemRow({ item, currentUrl }: { item: NavItem; currentUrl: string }) {
    const Icon = item.icon;
    const currentPath = normalizePath(currentUrl);
    const isActive = isRouteMatch(currentPath, item.href);

    if (item.disabled || !item.href) {
        return (
            <SidebarMenuItem>
                <SidebarMenuButton
                    disabled
                    tooltip={{ children: `${item.title} (Coming soon)` }}
                    className="cursor-not-allowed opacity-60"
                >
                    {Icon && <Icon className="size-4" aria-hidden="true" />}
                    <span className="truncate">{item.title}</span>
                    {item.badge && (
                        <Badge variant="outline" className="ml-auto px-1.5 py-0 text-[10px] font-normal">
                            {item.badge}
                        </Badge>
                    )}
                </SidebarMenuButton>
            </SidebarMenuItem>
        );
    }

    return (
        <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={isActive} tooltip={{ children: item.title }}>
                <Link href={item.href} prefetch>
                    {Icon && <Icon className="size-4" aria-hidden="true" />}
                    <span className="truncate">{item.title}</span>
                </Link>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

function SidebarNavGroupRow({
    group,
    currentUrl,
    activeGroupKey,
    groupKey,
    bestMatchHref,
}: {
    group: NavGroup;
    currentUrl: string;
    activeGroupKey: string | null;
    groupKey: string;
    bestMatchHref: string | null;
}) {
    const Icon = group.icon;
    const isThisGroupActive = activeGroupKey === groupKey && bestMatchHref !== null;

    return (
        <Collapsible defaultOpen={group.defaultOpen || isThisGroupActive} className="group/collapsible">
            <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip={{ children: group.title }} isActive={isThisGroupActive}>
                        {Icon && <Icon className="size-4" aria-hidden="true" />}
                        <span className="truncate">{group.title}</span>
                        <ChevronRight
                            className="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 motion-reduce:transition-none"
                            aria-hidden="true"
                        />
                    </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <SidebarMenuSub>
                        {group.items.map((subItem) => {
                            const isSubActive = Boolean(
                                isThisGroupActive && subItem.href && bestMatchHref && normalizePath(subItem.href) === bestMatchHref,
                            );
                            return (
                                <SidebarMenuSubItem key={subItem.title}>
                                    {subItem.disabled || !subItem.href ? (
                                        <span className="flex h-7 items-center justify-between rounded-md px-2 text-xs text-muted-foreground opacity-60">
                                            <span className="truncate">{subItem.title}</span>
                                            {subItem.badge && (
                                                <span className="ml-2 text-[10px]">{subItem.badge}</span>
                                            )}
                                        </span>
                                    ) : (
                                        <SidebarMenuSubButton asChild isActive={isSubActive}>
                                            <Link href={subItem.href} prefetch>
                                                <span className="truncate">{subItem.title}</span>
                                            </Link>
                                        </SidebarMenuSubButton>
                                    )}
                                </SidebarMenuSubItem>
                            );
                        })}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}

export function AppSidebar({ moduleConfig }: { moduleConfig?: ModuleShellConfig }) {
    const page = usePage();
    const ModuleIcon = moduleConfig?.icon;
    const currentPath = normalizePath(page.url);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const lastRevealedPathRef = useRef<string | null>(null);

    const readSavedScroll = useCallback((): number => {
        if (lastSidebarScrollTop !== null) {
            return lastSidebarScrollTop;
        }
        try {
            const raw = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
            const parsed = raw !== null ? Number(raw) : 0;
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
        } catch {
            return 0;
        }
    }, []);

    const saveScroll = useCallback((top: number) => {
        lastSidebarScrollTop = top;
        try {
            sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(Math.round(top)));
        } catch {
            // Ignore storage errors
        }
    }, []);

    const handleSidebarScroll = useCallback(
        (e: React.UIEvent<HTMLDivElement>) => {
            saveScroll(e.currentTarget.scrollTop);
        },
        [saveScroll],
    );

    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const saved = readSavedScroll();
        if (saved > 0) {
            container.scrollTop = saved;
        }
    }, [readSavedScroll]);

    useEffect(() => {
        if (lastRevealedPathRef.current === currentPath) {
            return;
        }
        lastRevealedPathRef.current = currentPath;

        const container = scrollContainerRef.current;
        if (!container) return;

        const frame = requestAnimationFrame(() => {
            const activeEl =
                (container.querySelector('[data-sidebar="menu-sub-button"][data-active="true"]') as HTMLElement | null) ||
                (container.querySelector('[data-sidebar="menu-button"][data-active="true"]') as HTMLElement | null);

            if (!activeEl) return;

            const cRect = container.getBoundingClientRect();
            const eRect = activeEl.getBoundingClientRect();
            const padding = 8;

            if (eRect.top < cRect.top + padding) {
                const delta = eRect.top - (cRect.top + padding);
                container.scrollTop = Math.max(0, container.scrollTop + delta);
                saveScroll(container.scrollTop);
            } else if (eRect.bottom > cRect.bottom - padding) {
                const delta = eRect.bottom - (cRect.bottom - padding);
                container.scrollTop = container.scrollTop + delta;
                saveScroll(container.scrollTop);
            }
        });

        return () => cancelAnimationFrame(frame);
    }, [currentPath, saveScroll]);

    let globalBestHref: string | null = null;
    let globalActiveGroupKey: string | null = null;
    if (moduleConfig) {
        for (const section of moduleConfig.navSections) {
            for (const group of section.groups ?? []) {
                const gKey = `${section.label}:${group.title}`;
                for (const subItem of group.items) {
                    if (isRouteMatch(currentPath, subItem.href)) {
                        const norm = normalizePath(subItem.href!);
                        if (!globalBestHref || norm.length > globalBestHref.length || (norm.length === globalBestHref.length && group.title === 'Suppliers')) {
                            globalBestHref = norm;
                            globalActiveGroupKey = gKey;
                        }
                    }
                }
            }
        }
    }

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="shrink-0">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={moduleConfig ? moduleConfig.homeHref : '/dashboard'} prefetch>
                                {moduleConfig && ModuleIcon ? (
                                    <>
                                        <div
                                            className="flex aspect-square size-8 items-center justify-center rounded-lg text-white"
                                            style={{ backgroundColor: `var(${moduleConfig.accentColorVar})` }}
                                        >
                                            <ModuleIcon className="size-4" aria-hidden="true" />
                                        </div>
                                        <div className="grid flex-1 text-left text-sm leading-tight">
                                            <span className="truncate font-semibold">{moduleConfig.name}</span>
                                            <span className="truncate text-xs text-muted-foreground">SaaS ERP</span>
                                        </div>
                                    </>
                                ) : (
                                    <AppLogo />
                                )}
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent
                ref={scrollContainerRef}
                onScroll={handleSidebarScroll}
                className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
            >
                {moduleConfig ? (
                    moduleConfig.navSections.map((section) => (
                        <SidebarGroup key={section.label}>
                            <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
                            <SidebarMenu>
                                {section.items?.map((item) => (
                                    <SidebarNavItemRow key={item.title} item={item} currentUrl={page.url} />
                                ))}
                                {section.groups?.map((group) => {
                                    const gKey = `${section.label}:${group.title}`;
                                    return (
                                        <SidebarNavGroupRow
                                            key={group.title}
                                            group={group}
                                            currentUrl={page.url}
                                            groupKey={gKey}
                                            activeGroupKey={globalActiveGroupKey}
                                            bestMatchHref={globalBestHref}
                                        />
                                    );
                                })}
                            </SidebarMenu>
                        </SidebarGroup>
                    ))
                ) : (
                    <NavMain items={coreNavItems} />
                )}
            </SidebarContent>

            <SidebarFooter className="shrink-0">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
