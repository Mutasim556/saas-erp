import { StatCard, type StatCardColor } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import GroceryLayout from '../../layouts/GroceryLayout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import {
    BarChart3,
    Boxes,
    CheckCircle2,
    Package,
    ShoppingBag,
    ShoppingBasket,
    ShoppingCart,
    Users,
} from 'lucide-react';

interface GroceryModuleProps {
    module: {
        name: string;
        identifier: string;
        version: string;
        description: string;
        currency: string;
        timezone: string;
        supportedLocales: string[];
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Grocery',
        href: '/grocery',
    },
];

const plannedCapabilities: Array<{
    title: string;
    description: string;
    icon: typeof Package;
    color: StatCardColor;
}> = [
    {
        title: 'Product Management',
        description: 'Categories, brands, units, variants & pricing',
        icon: Package,
        color: 'emerald',
    },
    {
        title: 'Inventory Management',
        description: 'Immutable ledger, batches & FEFO expiry',
        icon: Boxes,
        color: 'indigo',
    },
    {
        title: 'Purchase Management',
        description: 'Suppliers, purchase drafts & landed costs',
        icon: ShoppingBag,
        color: 'amber',
    },
    {
        title: 'Sales & POS',
        description: 'Fast POS, mixed tenders & thermal receipts',
        icon: ShoppingCart,
        color: 'blue',
    },
    {
        title: 'Customer Management',
        description: 'Credit limits, baki khata & due collection',
        icon: Users,
        color: 'rose',
    },
    {
        title: 'Reports & Analytics',
        description: 'Sales, stock valuation & gross profit',
        icon: BarChart3,
        color: 'violet',
    },
];

export default function GroceryDashboardIndex({ module }: GroceryModuleProps) {
    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={`${module.name} Workspace`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Welcome Header */}
                <section
                    aria-labelledby="grocery-welcome-heading"
                    className="rounded-xl border border-border/70 bg-card p-6 shadow-xs transition-colors duration-200 motion-reduce:transition-none"
                >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-4">
                            <div
                                className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[var(--grocery-primary)]/12 text-[var(--grocery-primary)]"
                                aria-hidden="true"
                            >
                                <ShoppingBasket className="size-6" />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1
                                        id="grocery-welcome-heading"
                                        className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
                                    >
                                        {module.name} Workspace
                                    </h1>
                                    <Badge
                                        variant="secondary"
                                        className="border-[var(--grocery-primary)]/30 bg-[var(--grocery-primary)]/10 text-[var(--grocery-primary)]"
                                    >
                                        v{module.version}
                                    </Badge>
                                </div>
                                <p className="max-w-2xl text-sm text-muted-foreground">
                                    {module.description} Built for multi-shop retail operations in Bangladesh with{' '}
                                    <span className="font-medium text-foreground">{module.currency}</span> currency and{' '}
                                    <span className="font-medium text-foreground">{module.timezone}</span> timezone defaults.
                                </p>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 self-start rounded-lg border border-[var(--grocery-success)]/30 bg-[var(--grocery-success)]/10 px-3 py-1.5 text-xs font-medium text-[var(--grocery-success)]">
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            <span>Module Initialized</span>
                        </div>
                    </div>
                </section>

                {/* Planned Capabilities Grid */}
                <section aria-labelledby="grocery-capabilities-heading" className="space-y-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 id="grocery-capabilities-heading" className="text-base font-semibold text-foreground">
                                Planned Module Capabilities
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Informational preview — domain features will be enabled incrementally in upcoming roadmap tasks.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {plannedCapabilities.map((item) => (
                            <StatCard
                                key={item.title}
                                title={item.title}
                                value="Planned"
                                subtitle={item.description}
                                icon={item.icon}
                                color={item.color}
                            />
                        ))}
                    </div>
                </section>
            </div>
        </GroceryLayout>
    );
}
