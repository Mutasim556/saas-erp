import AppearanceToggleDropdown from '@/components/appearance-dropdown';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { BusinessSwitcher } from '@/components/business-switcher';
import { LanguageSwitcher } from '@/components/language-switcher';
import { ModuleSwitcher } from '@/components/module-switcher';
import { NavigationSearch } from '@/components/navigation-search';
import { NotificationMenu } from '@/components/notification-menu';
import { ShopSelector } from '@/components/shop-selector';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { type ModuleShellConfig } from '@/types/navigation';

interface AppSidebarHeaderProps {
    breadcrumbs?: BreadcrumbItemType[];
    moduleConfig?: ModuleShellConfig;
}

export function AppSidebarHeader({ breadcrumbs = [], moduleConfig }: AppSidebarHeaderProps) {
    return (
        <header className="erp-topbar z-20 mx-2 mt-2 flex h-16 shrink-0 items-center justify-between gap-2 rounded-xl border border-white/15 px-4 shadow-xs transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-6">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <div className="min-w-0 truncate">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {moduleConfig && <NavigationSearch sections={moduleConfig.navSections} />}
                <BusinessSwitcher />
                {moduleConfig && <ModuleSwitcher moduleConfig={moduleConfig} />}
                {moduleConfig && <ShopSelector />}
                <LanguageSwitcher />
                <AppearanceToggleDropdown />
                <NotificationMenu />
            </div>
        </header>
    );
}
