import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { groceryShellConfig } from '../config/navigation';

interface GroceryLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default function GroceryLayout({ children, breadcrumbs }: GroceryLayoutProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs} moduleConfig={groceryShellConfig}>
            {children}
        </AppLayout>
    );
}
