import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    BookOpen,
    Boxes,
    CalendarClock,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    Layers,
    MoreHorizontal,
    RotateCcw,
    Search,
    Settings,
    ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar } from '@/components/erp-ui';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface ExpiryItem {
    id: number;
    batch_id: number;
    batch_code: string;
    manufacturer_batch_number: string | null;
    manufacturing_date?: string | null;
    expiry_date: string | null;
    batch_status?: string;
    product_name: string;
    variant_name: string;
    variant_sku: string;
    warehouse_name: string;
    quantity_on_hand: string;
    unit_short_name: string;
    expiry_status: string;
    expiry_status_label: string;
    remaining_days: number | null;
    is_eligible_for_sale: boolean;
}

interface Props {
    items: ExpiryItem[];
    stats: {
        total: number;
        safe: number;
        expiring_soon: number;
        near_expiry: number;
        critical: number;
        expires_today: number;
        expired: number;
        unknown: number;
    };
    warehouses: { id: number; name: string; code: string }[];
    filters: { search: string; warehouse_id: string; expiry_status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Expiry Management', href: '/grocery/expiry' },
];

function expiryBadge(status: string, label: string) {
    switch (status) {
        case 'safe':
            return <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">{label}</Badge>;
        case 'expiring_soon':
            return <Badge variant="outline" className="border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300">{label}</Badge>;
        case 'near_expiry':
            return <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">{label}</Badge>;
        case 'critical':
        case 'expires_today':
            return <Badge variant="outline" className="border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300">{label}</Badge>;
        case 'expired':
            return <Badge variant="outline" className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300">{label}</Badge>;
        default:
            return <Badge variant="secondary">{label}</Badge>;
    }
}

export default function ExpiryIndex({ items, stats, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || 'all');
    const [expiryStatus, setExpiryStatus] = useState(filters.expiry_status || 'all');
    const { activeRowId, activateRow } = useActiveRow<number>();
    const [selectedItem, setSelectedItem] = useState<ExpiryItem | null>(null);

    const applyFilters = (overrideStatus?: string) => {
        const nextStatus = overrideStatus ?? expiryStatus;
        if (overrideStatus !== undefined) setExpiryStatus(overrideStatus);
        router.get(
            '/grocery/expiry',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                expiry_status: nextStatus !== 'all' ? nextStatus : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setExpiryStatus('all');
        router.get('/grocery/expiry', {}, { preserveState: true, replace: true });
    };

    const hasAnyFilter = Boolean(search || warehouseId !== 'all' || expiryStatus !== 'all');

    const columns = useMemo<ColumnDef<ExpiryItem>[]>(
        () => [
            {
                id: 'product_name',
                accessorKey: 'product_name',
                meta: { label: 'Product / SKU' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Product / SKU" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.product_name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant_sku}</div>
                    </div>
                ),
            },
            {
                id: 'batch_code',
                accessorKey: 'batch_code',
                meta: { label: 'Batch & Lot' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Batch" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-mono text-xs font-semibold">{row.original.batch_code}</div>
                        {row.original.manufacturer_batch_number && (
                            <div className="font-mono text-[11px] text-muted-foreground">{row.original.manufacturer_batch_number}</div>
                        )}
                    </div>
                ),
            },
            {
                id: 'warehouse_name',
                accessorKey: 'warehouse_name',
                meta: { label: 'Warehouse' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Warehouse" />,
                cell: ({ row }) => <span className="text-xs">{row.original.warehouse_name}</span>,
            },
            {
                id: 'expiry_date',
                accessorKey: 'expiry_date',
                meta: { label: 'Expiry Date' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Expiry Date" />,
                cell: ({ row }) => (
                    <div className="text-xs">
                        <div className="font-medium">{row.original.expiry_date || 'Not Recorded'}</div>
                        {row.original.remaining_days !== null && (
                            <div className="text-muted-foreground">{row.original.remaining_days} days remaining</div>
                        )}
                    </div>
                ),
            },
            {
                id: 'quantity_on_hand',
                accessorKey: 'quantity_on_hand',
                meta: { label: 'Physical Qty' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Physical Qty" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-medium">
                        {formatQuantity(row.original.quantity_on_hand, row.original.unit_short_name)}
                    </div>
                ),
            },
            {
                id: 'expiry_status',
                accessorKey: 'expiry_status',
                meta: { label: 'Classification' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Classification" />,
                cell: ({ row }) => expiryBadge(row.original.expiry_status, row.original.expiry_status_label),
            },
            {
                id: 'is_eligible_for_sale',
                accessorKey: 'is_eligible_for_sale',
                meta: { label: 'Sale Eligibility' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Sale Eligibility" />,
                cell: ({ row }) => (
                    <Badge variant={row.original.is_eligible_for_sale ? 'outline' : 'destructive'} className="text-xs">
                        {row.original.is_eligible_for_sale ? 'Saleable' : 'Restricted'}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Details"
                                onClick={() => {
                                    activateRow(item.id);
                                    setSelectedItem(item);
                                }}
                            >
                                <Eye className="h-4 w-4" />
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button type="button" variant="ghost" size="icon" title="More Actions">
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem asChild>
                                        <Link href={`/grocery/batches/${item.batch_id}`}>
                                            <Layers className="mr-2 h-4 w-4" /> View Batch Record
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href={`/grocery/current-stock?search=${encodeURIComponent(item.variant_sku)}`}>
                                            <Boxes className="mr-2 h-4 w-4" /> View Current Stock
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href={`/grocery/stock-ledger?search=${encodeURIComponent(item.variant_sku)}`}>
                                            <BookOpen className="mr-2 h-4 w-4" /> View Stock Ledger
                                        </Link>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    );
                },
            },
        ],
        [activateRow],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expiry Management" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Expiry Management"
                    description="Monitor batch shelf life, FEFO sale eligibility, and business warning thresholds across warehouses."
                    icon={CalendarClock}
                    accent="amber"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{stats.total} Batch Locations</Badge>}
                    actions={
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => window.open('/grocery/expiry/export', '_blank')}>
                                <Download className="mr-1.5 h-4 w-4" /> Export CSV
                            </Button>
                            <Button size="sm" asChild>
                                <Link href="/grocery/expiry/settings">
                                    <Settings className="mr-1.5 h-4 w-4" /> Warning Settings
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard
                        index={0}
                        title="Monitored Locations"
                        value={stats.total}
                        subtitle="Positive-stock batch locations"
                        icon={CalendarClock}
                        color="indigo"
                        active={expiryStatus === 'all'}
                        onClick={() => applyFilters('all')}
                    />
                    <MetricCard
                        index={1}
                        title="Safe"
                        value={stats.safe}
                        subtitle="Above early warning threshold"
                        icon={CheckCircle2}
                        color="emerald"
                        active={expiryStatus === 'safe'}
                        onClick={() => applyFilters('safe')}
                    />
                    <MetricCard
                        index={2}
                        title="Early Warning"
                        value={stats.expiring_soon}
                        subtitle="Within early warning window"
                        icon={Clock}
                        color="blue"
                        active={expiryStatus === 'expiring_soon'}
                        onClick={() => applyFilters('expiring_soon')}
                    />
                    <MetricCard
                        index={3}
                        title="Near Expiry"
                        value={stats.near_expiry}
                        subtitle="Actionable clearance window"
                        icon={AlertTriangle}
                        color="amber"
                        active={expiryStatus === 'near_expiry'}
                        onClick={() => applyFilters('near_expiry')}
                    />
                    <MetricCard
                        index={4}
                        title="Critical / Today"
                        value={stats.critical + stats.expires_today}
                        subtitle="Urgent FEFO priority"
                        icon={ShieldAlert}
                        color="violet"
                        active={expiryStatus === 'critical'}
                        onClick={() => applyFilters('critical')}
                    />
                    <MetricCard
                        index={5}
                        title="Expired"
                        value={stats.expired}
                        subtitle="Blocked from ordinary sale"
                        icon={AlertTriangle}
                        color="rose"
                        active={expiryStatus === 'expired'}
                        onClick={() => applyFilters('expired')}
                    />
                </MetricCardGrid>

                <ErpFilterBar>
                    <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search product, SKU, batch code..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={expiryStatus} onValueChange={setExpiryStatus}>
                            <SelectTrigger><SelectValue placeholder="All Classifications" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Classifications</SelectItem>
                                <SelectItem value="safe">Safe</SelectItem>
                                <SelectItem value="expiring_soon">Early Warning</SelectItem>
                                <SelectItem value="near_expiry">Near Expiry</SelectItem>
                                <SelectItem value="critical">Critical</SelectItem>
                                <SelectItem value="expires_today">Expiring Today</SelectItem>
                                <SelectItem value="expired">Expired</SelectItem>
                                <SelectItem value="unknown">Unknown Expiry</SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="flex items-center justify-end gap-2">
                            <Button size="sm" onClick={() => applyFilters()}>Apply</Button>
                            <Button size="sm" variant="ghost" onClick={resetFilters}>
                                <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {items.length === 0 ? (
                    <EmptyState
                        icon={CalendarClock}
                        title={hasAnyFilter ? 'No batch locations match the active filters' : 'No Monitored Batch-Location Stock'}
                        description={
                            hasAnyFilter
                                ? 'Adjust your search, warehouse, or classification filter to view matching batches.'
                                : 'Zero monitored records means no positive-stock batches are currently tracked here — register batches and receive stock to begin expiry monitoring.'
                        }
                        action={
                            <div className="flex flex-wrap justify-center gap-2">
                                <Button variant="outline" asChild><Link href="/grocery/batches">Batch Management</Link></Button>
                                <Button variant="outline" asChild><Link href="/grocery/expiry/settings">Expiry Settings</Link></Button>
                                <Button asChild><Link href="/grocery/current-stock">Current Stock</Link></Button>
                            </div>
                        }
                    />
                ) : (
                    <DataTable
                        tableId="grocery_expiry_monitoring"
                        columns={columns}
                        data={items}
                        getRowId={(r) => String(r.id)}
                        defaultColumnPinning={{ left: ['product_name'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>

            <FinancialWorkspaceDialog
                open={Boolean(selectedItem)}
                onOpenChange={(open) => !open && setSelectedItem(null)}
                title={selectedItem ? `${selectedItem.product_name} — ${selectedItem.batch_code}` : ''}
                subtitle={selectedItem ? `${selectedItem.variant_sku} • ${selectedItem.warehouse_name}` : ''}
                icon={<CalendarClock className="h-5 w-5" />}
                footer={<Button type="button" variant="outline" onClick={() => setSelectedItem(null)}>Close</Button>}
            >
                {selectedItem && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border p-4 text-xs sm:grid-cols-3">
                        <div><span className="text-muted-foreground">Batch Code:</span> <span className="font-mono font-semibold">{selectedItem.batch_code}</span></div>
                        <div><span className="text-muted-foreground">Mfg Lot:</span> <span className="font-mono">{selectedItem.manufacturer_batch_number || '—'}</span></div>
                        <div><span className="text-muted-foreground">Physical Qty:</span> <span className="font-mono font-semibold">{formatQuantity(selectedItem.quantity_on_hand, selectedItem.unit_short_name)}</span></div>
                        <div><span className="text-muted-foreground">Expiry Date:</span> <span className="font-medium">{selectedItem.expiry_date || 'Not Recorded'}</span></div>
                        <div><span className="text-muted-foreground">Remaining Days:</span> <span className="font-mono">{selectedItem.remaining_days ?? '—'}</span></div>
                        <div><span className="text-muted-foreground">Sale Eligibility:</span> <span className="font-semibold">{selectedItem.is_eligible_for_sale ? 'Saleable' : 'Restricted'}</span></div>
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
