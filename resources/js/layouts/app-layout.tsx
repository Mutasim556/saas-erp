import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { type BreadcrumbItem } from '@/types';
import { type ModuleShellConfig } from '@/types/navigation';

interface AppLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
    moduleConfig?: ModuleShellConfig;
}

export default ({ children, breadcrumbs, moduleConfig, ...props }: AppLayoutProps) => (
    <AppLayoutTemplate breadcrumbs={breadcrumbs} moduleConfig={moduleConfig} {...props}>
        {children}
    </AppLayoutTemplate>
);
