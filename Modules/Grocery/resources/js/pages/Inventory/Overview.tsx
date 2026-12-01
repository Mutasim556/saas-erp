import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    ArrowDownLeft,
    ArrowUpRight,
    Boxes,
    CheckCircle2,
    Layers,
    PackageCheck,
    RefreshCw,
    Warehouse,
} from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface InventoryStats {
    tracked_variants: number;
    total_on_hand: string;
    total_reserved: string;
    total_available: string;
    total_movements: number;
    active_warehouses: number;
}

interface WarehouseSummaryItem {
    id: number;
    name: string;
    code: string;
    is_active: boolean;
    variant_count: number;
    total_on_hand: string;
    total_available: string;
}

interface MovementItem {
    id: number;
    warehouse_name: string;
    product_name: string;
    variant_name: string;
    variant_sku: string;
    movement_type_label: string;
    direction: string;
    quantity: string;
    unit_short_name: string;
    balance_after: string;
    created_at: string | null;
}

interface Props {
    stats: InventoryStats;
    warehouseSummary: WarehouseSummaryItem[];
    recentMovements: MovementItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
];

export default function InventoryOverview({ stats, warehouseSummary, recentMovements }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventory Overview" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Inventory Overview"
                    description="Read-only monitoring of physical stock balances, warehouse distribution, and movement ledger activity."
                    icon={Boxes}
                    accent="teal"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            {stats.active_warehouses} Active Warehouse{stats.active_warehouses === 1 ? '' : 's'}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/inventory/balances">
                                    <Boxes className="mr-2 h-4 w-4" />
                                    Stock Balances
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/inventory/movements">
                                    <Activity className="mr-2 h-4 w-4" />
                                    Stock Movements
                                </Link>
                            </Button>
                            <Button size="sm" className="bg-teal-600 text-white hover:bg-teal-700" asChild>
                                <Link href="/grocery/inventory/reconciliation">
                                    <RefreshCw className="mr-2 h-4 w-4" />
                                    Reconciliation
                                </Link>
                            </Button>
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        title="Tracked Variants"
                        value={stats.tracked_variants}
                        subtitle={`Across ${stats.active_warehouses} active warehouse${stats.active_warehouses === 1 ? '' : 's'}`}
                        icon={Layers}
                        color="indigo"
                    />
                    <StatCard
                        title="Total On-Hand"
                        value={stats.total_on_hand}
                        subtitle="Physical stock in base units"
                        icon={Boxes}
                        color="blue"
                    />
                    <StatCard
                        title="Available Stock"
                        value={stats.total_available}
                        subtitle={`Reserved: ${stats.total_reserved}`}
                        icon={PackageCheck}
                        color="emerald"
                    />
                    <StatCard
                        title="Ledger Movements"
                        value={stats.total_movements}
                        subtitle="Immutable audit entries"
                        icon={Activity}
                        color="amber"
                    />
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <ErpSectionCard
                        title="Warehouse Summary"
                        description="Physical stock distribution by warehouse"
                        icon={Warehouse}
                        accent="teal"
                    >
                        {warehouseSummary.length === 0 ? (
                            <EmptyState
                                icon={Warehouse}
                                title="No warehouses configured"
                                description="Configure at least one warehouse to monitor stock balances."
                            />
                        ) : (
                            <div className="space-y-3">
                                {warehouseSummary.map((wh) => (
                                    <div
                                        key={wh.id}
                                        className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/20 p-3.5 transition-colors hover:bg-muted/40"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2 font-medium">
                                                <span>{wh.name}</span>
                                                {wh.code && (
                                                    <Badge variant="outline" className="font-mono text-[11px]">
                                                        {wh.code}
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                {wh.variant_count} tracked variant{wh.variant_count === 1 ? '' : 's'}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-semibold tabular-nums">{wh.total_on_hand}</div>
                                            <div className="text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                Avail: {wh.total_available}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>

                    <ErpSectionCard
                        title="Recent Movements"
                        description="Latest stock ledger entries"
                        icon={Activity}
                        accent="blue"
                        actions={
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/grocery/inventory/movements">View all</Link>
                            </Button>
                        }
                    >
                        {recentMovements.length === 0 ? (
                            <EmptyState
                                icon={CheckCircle2}
                                title="No stock movements recorded yet"
                                description="Movements will appear here once opening stock, purchases, or sales are posted."
                            />
                        ) : (
                            <div className="space-y-3">
                                {recentMovements.map((m) => (
                                    <div
                                        key={m.id}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5 transition-colors hover:bg-muted/40"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                {m.direction === 'in' ? (
                                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                                        <ArrowDownLeft className="h-3.5 w-3.5" />
                                                    </span>
                                                ) : (
                                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                                        <ArrowUpRight className="h-3.5 w-3.5" />
                                                    </span>
                                                )}
                                                <span className="truncate font-medium">{m.product_name}</span>
                                            </div>
                                            <p className="mt-0.5 truncate pl-8 text-xs text-muted-foreground">
                                                {m.variant_sku} · {m.warehouse_name} · {m.movement_type_label}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <div
                                                className={`font-semibold tabular-nums ${
                                                    m.direction === 'in'
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-rose-600 dark:text-rose-400'
                                                }`}
                                            >
                                                {m.direction === 'in' ? '+' : '-'}
                                                {m.quantity} {m.unit_short_name}
                                            </div>
                                            <div className="text-xs text-muted-foreground tabular-nums">
                                                Bal: {m.balance_after}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>
                </div>
            </div>
        </AppLayout>
    );
}
