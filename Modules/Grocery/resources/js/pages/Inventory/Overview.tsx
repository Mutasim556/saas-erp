import { Head, Link, router } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    Boxes,
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Layers,
    PackageCheck,
    PackagePlus,
    RefreshCw,
    ShieldAlert,
    Warehouse,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface InventoryStats {
    tracked_variants: number;
    verified_carrying_value: string;
    unit_breakdown: string;
    total_movements: number;
    active_warehouses: number;
}

interface WarehouseUnitBreakdown {
    unit: string;
    physical: string;
    available: string;
}

interface WarehouseSummaryItem {
    id: number;
    name: string;
    code: string;
    shop_name: string;
    is_active: boolean;
    variant_count: number;
    carrying_value: string;
    unit_breakdown: WarehouseUnitBreakdown[];
}

interface AvailabilitySummary {
    total_variants: number;
    in_stock: number;
    out_of_stock: number;
    uninitialized: number;
}

interface ExceptionSummary {
    low_stock_configured: boolean;
    low_stock_policies: number;
    restricted_count: number;
    open_discrepancies: number;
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
    balance_before: string;
    balance_after: string;
    notes?: string | null;
    created_at: string | null;
}

interface Props {
    stats: InventoryStats;
    warehouseSummary: WarehouseSummaryItem[];
    availability: AvailabilitySummary;
    exceptions: ExceptionSummary;
    recentMovements: MovementItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
];

export default function InventoryOverview({ stats, warehouseSummary, availability, exceptions, recentMovements }: Props) {
    const [selectedMovement, setSelectedMovement] = useState<MovementItem | null>(null);

    const totalAvail = Math.max(1, availability.total_variants);
    const inStockPct = Math.round((availability.in_stock / totalAvail) * 100);
    const outPct = Math.round((availability.out_of_stock / totalAvail) * 100);
    const uninitPct = Math.max(0, 100 - inStockPct - outPct);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventory Overview" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Inventory Overview"
                    description="Read-only monitoring of unit-grouped stock balances, warehouse distribution, and movement activity."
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

                {/* Row 2: 4 Clickable Colorful KPI Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <div className="cursor-pointer" onClick={() => router.visit('/grocery/current-stock')}>
                        <StatCard
                            title="Stocked Variants"
                            value={stats.tracked_variants}
                            subtitle={stats.unit_breakdown}
                            icon={Layers}
                            color="indigo"
                        />
                    </div>
                    <div className="cursor-pointer" onClick={() => router.visit('/grocery/valuation')}>
                        <StatCard
                            title="Known Inventory Value"
                            value={formatBdt(stats.verified_carrying_value)}
                            subtitle="Cost-layer carrying value"
                            icon={PackageCheck}
                            color="emerald"
                        />
                    </div>
                    <div className="cursor-pointer" onClick={() => router.visit('/businesses/warehouses')}>
                        <StatCard
                            title="Active Warehouses"
                            value={stats.active_warehouses}
                            subtitle="Authorized storage locations"
                            icon={Warehouse}
                            color="blue"
                        />
                    </div>
                    <div className="cursor-pointer" onClick={() => router.visit('/grocery/inventory/movements')}>
                        <StatCard
                            title="Ledger Movements"
                            value={stats.total_movements}
                            subtitle="Immutable audit entries"
                            icon={Activity}
                            color="amber"
                        />
                    </div>
                </div>

                {/* Row 3 & 4: Left Column (Warehouse Summary + Availability + Exceptions) | Right Column (Recent Movements) */}
                <div className="grid items-start gap-5 lg:grid-cols-2">
                    <div className="flex flex-col gap-5">
                        <ErpSectionCard
                            title="Warehouse Summary"
                            description="Unit-grouped physical & available stock by warehouse"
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
                                        <div key={wh.id} className="rounded-lg border p-3.5 transition-colors hover:bg-muted/30">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <div className="font-semibold">{wh.name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {wh.code} • {wh.shop_name} • {wh.variant_count} stocked variants
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-sm font-semibold text-emerald-600">
                                                        {formatBdt(wh.carrying_value)}
                                                    </span>
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link href={`/grocery/current-stock?warehouse_id=${wh.id}`}>View Stock</Link>
                                                    </Button>
                                                </div>
                                            </div>
                                            <div className="mt-2.5 flex flex-wrap gap-2">
                                                {wh.unit_breakdown.length > 0 ? (
                                                    wh.unit_breakdown.map((u) => (
                                                        <Badge key={u.unit} variant="secondary" className="font-mono text-xs">
                                                            {u.physical} {u.unit} (Avail: {u.available} {u.unit})
                                                        </Badge>
                                                    ))
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">No positive stock</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ErpSectionCard>

                        <ErpSectionCard
                            title="Inventory Availability"
                            description={`Variant distribution across ${availability.total_variants} catalog variants`}
                            icon={Layers}
                            accent="indigo"
                        >
                            <div className="space-y-3">
                                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                                    <div className="bg-emerald-500" style={{ width: `${inStockPct}%` }} title={`In Stock: ${availability.in_stock}`} />
                                    <div className="bg-rose-500" style={{ width: `${outPct}%` }} title={`Out of Stock: ${availability.out_of_stock}`} />
                                    <div className="bg-slate-400" style={{ width: `${uninitPct}%` }} title={`Uninitialized: ${availability.uninitialized}`} />
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                                    <Link href="/grocery/current-stock" className="rounded-lg border p-2 hover:bg-muted/40">
                                        <div className="font-mono text-base font-bold text-emerald-600">{availability.in_stock}</div>
                                        <div className="text-muted-foreground">In Stock</div>
                                    </Link>
                                    <Link href="/grocery/current-stock" className="rounded-lg border p-2 hover:bg-muted/40">
                                        <div className="font-mono text-base font-bold text-rose-600">{availability.out_of_stock}</div>
                                        <div className="text-muted-foreground">Out of Stock</div>
                                    </Link>
                                    <Link href="/grocery/current-stock" className="rounded-lg border p-2 hover:bg-muted/40">
                                        <div className="font-mono text-base font-bold text-slate-600">{availability.uninitialized}</div>
                                        <div className="text-muted-foreground">Uninitialized</div>
                                    </Link>
                                </div>
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard
                            title="Inventory Exceptions"
                            description="Active monitoring policies, restricted stock, and transfer discrepancies"
                            icon={AlertTriangle}
                            accent="amber"
                        >
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <Link href="/grocery/low-stock" className="rounded-lg border p-2.5 hover:bg-muted/40">
                                    <div className="font-medium">Low-Stock Alerts</div>
                                    <div className="mt-1 font-mono font-semibold text-amber-600">
                                        {exceptions.low_stock_configured ? `${exceptions.low_stock_policies} Policies` : 'Not Configured'}
                                    </div>
                                </Link>
                                <Link href="/grocery/stock-safety" className="rounded-lg border p-2.5 hover:bg-muted/40">
                                    <div className="font-medium">Restricted Stock</div>
                                    <div className="mt-1 font-mono font-semibold text-rose-600">{exceptions.restricted_count} Records</div>
                                </Link>
                                <Link href="/grocery/in-transit-stock" className="rounded-lg border p-2.5 hover:bg-muted/40">
                                    <div className="font-medium">Discrepancies</div>
                                    <div className="mt-1 font-mono font-semibold text-indigo-600">{exceptions.open_discrepancies} Open</div>
                                </Link>
                            </div>
                        </ErpSectionCard>
                    </div>

                    {/* Right Column: Recent Movements */}
                    <ErpSectionCard
                        title="Recent Movements"
                        description="Latest immutable stock ledger entries (click row for details)"
                        icon={Activity}
                        accent="blue"
                        actions={
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/grocery/inventory/movements">View All</Link>
                            </Button>
                        }
                    >
                        {recentMovements.length === 0 ? (
                            <EmptyState icon={Activity} title="No movements yet" description="Stock movements will appear here as transactions post." />
                        ) : (
                            <div className="divide-y">
                                {recentMovements.map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setSelectedMovement(m)}
                                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-muted/40"
                                    >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                            {m.direction === 'in' ? (
                                                <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-600" />
                                            ) : (
                                                <ArrowUpRight className="h-4 w-4 shrink-0 text-rose-600" />
                                            )}
                                            <div className="min-w-0">
                                                <div className="truncate text-sm font-medium">{m.product_name}</div>
                                                <div className="truncate text-xs text-muted-foreground">
                                                    {m.movement_type_label} • {m.warehouse_name}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <div className={`font-mono text-sm font-semibold ${m.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {m.direction === 'in' ? '+' : '-'}
                                                {m.quantity} {m.unit_short_name}
                                            </div>
                                            <div className="text-[11px] text-muted-foreground">Bal: {m.balance_after}</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>
                </div>

                {/* Row 5: Quick Operations */}
                <ErpSectionCard title="Quick Operations" description="Direct shortcuts to verified inventory workflows" icon={CheckCircle2} accent="emerald">
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/opening-stock"><PackagePlus className="mr-1.5 h-4 w-4" /> Opening Stock</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/stock-transfers/create"><ArrowLeftRight className="mr-1.5 h-4 w-4" /> New Stock Transfer</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/stock-adjustments/create"><ClipboardCheck className="mr-1.5 h-4 w-4" /> New Stock Adjustment</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/stock-counts/create"><ClipboardList className="mr-1.5 h-4 w-4" /> New Stock Count</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/batches"><Layers className="mr-1.5 h-4 w-4" /> Batch Management</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/low-stock"><ShieldAlert className="mr-1.5 h-4 w-4" /> Low Stock Alerts</Link>
                        </Button>
                    </div>
                </ErpSectionCard>
            </div>

            <Dialog open={!!selectedMovement} onOpenChange={(o) => !o && setSelectedMovement(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Movement #{selectedMovement?.id} — {selectedMovement?.product_name}</DialogTitle>
                    </DialogHeader>
                    {selectedMovement && (
                        <div className="space-y-2 text-sm">
                            <div><strong>SKU:</strong> {selectedMovement.variant_sku}</div>
                            <div><strong>Warehouse:</strong> {selectedMovement.warehouse_name}</div>
                            <div><strong>Type:</strong> {selectedMovement.movement_type_label} ({selectedMovement.direction.toUpperCase()})</div>
                            <div><strong>Quantity:</strong> {selectedMovement.quantity} {selectedMovement.unit_short_name}</div>
                            <div><strong>Before / After:</strong> {selectedMovement.balance_before} → {selectedMovement.balance_after}</div>
                            <div><strong>Notes:</strong> {selectedMovement.notes || '—'}</div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
