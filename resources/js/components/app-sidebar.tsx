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
import AppLogo from './app-logo';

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
            <SidebarHeader>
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

            <SidebarContent>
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

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
