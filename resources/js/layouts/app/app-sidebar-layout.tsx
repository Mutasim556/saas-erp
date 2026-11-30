import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { resolveActiveModuleConfig } from '@/config/modules';
import { type BreadcrumbItem } from '@/types';
import { type ModuleShellConfig } from '@/types/navigation';

interface AppSidebarLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
    moduleConfig?: ModuleShellConfig;
}

export default function AppSidebarLayout({ children, breadcrumbs = [], moduleConfig }: AppSidebarLayoutProps) {
    const activeModuleConfig = moduleConfig ?? resolveActiveModuleConfig();

    return (
        <AppShell variant="sidebar">
            <AppSidebar moduleConfig={activeModuleConfig} />
            <AppContent variant="sidebar">
                <AppSidebarHeader breadcrumbs={breadcrumbs} moduleConfig={activeModuleConfig} />
                <div className="erp-scroll-region min-h-0 flex-1 overflow-x-hidden overflow-y-auto" scroll-region="">
                    {children}
                </div>
            </AppContent>
        </AppShell>
    );
}
