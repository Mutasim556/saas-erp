import { Head, Link, router, useForm } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    Bell,
    BookOpen,
    Boxes,
    CheckCircle2,
    Download,
    Eye,
    Plus,
    RefreshCw,
    ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface Props {
    activeAlerts: any[];
    alertHistory: any[];
    policies: any[];
    stats: {
        monitored_policies: number;
        active_alerts: number;
        critical_alerts: number;
        low_stock_alerts: number;
    };
    variants: { id: number; name: string; sku: string; product?: { name: string } | null; base_unit?: { short_name: string } | null }[];
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string }[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Low Stock Alerts', href: '/grocery/low-stock' },
];

function severityBadge(severity?: string) {
    switch (severity) {
        case 'out_of_stock':
            return <Badge variant="outline" className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300">Out of Stock</Badge>;
        case 'critical_stock':
            return <Badge variant="outline" className="border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300">Critical</Badge>;
        case 'low_stock':
            return <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">Low Stock</Badge>;
        default:
            return <Badge variant="secondary" className="capitalize">{String(severity || 'info').replace(/_/g, ' ')}</Badge>;
    }
}

export default function LowStockIndex({
    activeAlerts,
    alertHistory,
    policies,
    stats,
    variants,
    warehouses,
}: Props) {
    const [tab, setTab] = useState<'alerts' | 'policies' | 'history'>('alerts');
    const [policyModalOpen, setPolicyModalOpen] = useState(false);
    const [selectedAlert, setSelectedAlert] = useState<any>(null);
    const [evaluating, setEvaluating] = useState(false);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const { data, setData, post, processing, reset, errors } = useForm({
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
        scope_type: 'business',
        warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        safety_stock: '10',
        minimum_stock: '25',
        reorder_point: '50',
        target_stock: '100',
    });

    const evaluate = () => {
        setEvaluating(true);
        router.post(
            '/grocery/low-stock/evaluate',
            {},
            {
                preserveScroll: true,
                onFinish: () => setEvaluating(false),
            },
        );
    };

    const acknowledge = (id: number) => {
        activateRow(id);
        router.post(`/grocery/low-stock/alerts/${id}/acknowledge`, {}, { preserveScroll: true });
    };

    const submitPolicy = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/low-stock/policies', {
            preserveScroll: true,
            onSuccess: () => {
                setPolicyModalOpen(false);
                reset('safety_stock', 'minimum_stock', 'reorder_point', 'target_stock');
            },
        });
    };

    const alertColumns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'product',
                accessorFn: (r) => r.variant?.product?.name ?? '—',
                meta: { label: 'Product / SKU' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Product / SKU" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'current_stock',
                accessorKey: 'current_stock',
                meta: { label: 'Eligible Stock' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Eligible Stock" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-semibold">
                        {formatQuantity(row.original.current_stock, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'threshold_value',
                accessorKey: 'threshold_value',
                meta: { label: 'Threshold' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Threshold" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.threshold_value, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'advisory_replenishment_qty',
                accessorKey: 'advisory_replenishment_qty',
                meta: { label: 'Advisory Replenish' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Advisory Qty" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {formatQuantity(row.original.advisory_replenishment_qty ?? 0, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'severity',
                accessorKey: 'severity',
                meta: { label: 'Severity' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Severity" />,
                cell: ({ row }) => severityBadge(row.original.severity),
            },
            {
                id: 'status',
                accessorKey: 'status',
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => <Badge variant="outline" className="capitalize">{row.original.status}</Badge>,
            },
            {
                id: 'actions',
                enableHiding: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const a = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                title="Details"
                                onClick={() => {
                                    activateRow(a.id);
                                    setSelectedAlert(a);
                                }}
                            >
                                <Eye className="h-4 w-4" />
                            </Button>
                            {a.status === 'active' && (
                                <Button type="button" size="sm" variant="outline" onClick={() => acknowledge(a.id)}>
                                    Acknowledge
                                </Button>
                            )}
                        </div>
                    );
                },
            },
        ],
        [activateRow],
    );

    const policyColumns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'product',
                accessorFn: (r) => r.variant?.product?.name ?? '—',
                meta: { label: 'Product / SKU' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Product / SKU" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'scope_type',
                accessorKey: 'scope_type',
                meta: { label: 'Scope' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Scope" />,
                cell: ({ row }) => (
                    <span className="text-xs capitalize">
                        {row.original.warehouse?.name || row.original.shop?.name || row.original.scope_type}
                    </span>
                ),
            },
            {
                id: 'minimum_stock',
                accessorKey: 'minimum_stock',
                meta: { label: 'Minimum' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Minimum" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.minimum_stock, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'reorder_point',
                accessorKey: 'reorder_point',
                meta: { label: 'Reorder Point' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Reorder Point" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.reorder_point, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'target_stock',
                accessorKey: 'target_stock',
                meta: { label: 'Target Stock' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Target Stock" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-medium">
                        {formatQuantity(row.original.target_stock, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'monitoring_enabled',
                accessorKey: 'monitoring_enabled',
                meta: { label: 'Monitoring' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => (
                    <Badge variant={row.original.monitoring_enabled ? 'default' : 'secondary'}>
                        {row.original.monitoring_enabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                ),
            },
        ],
        [],
    );

    const noPoliciesConfigured = policies.length === 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Low Stock Alerts" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Low Stock Alerts & Replenishment"
                    description="Configure product and warehouse thresholds, evaluate eligible stock, and track advisory replenishment quantities."
                    icon={Bell}
                    accent="rose"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{stats.monitored_policies} Policies</Badge>}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/low-stock/export">
                                    <Download className="mr-1.5 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setPolicyModalOpen(true)}>
                                <Plus className="mr-1.5 h-4 w-4" /> Create Stock Policy
                            </Button>
                            <Button size="sm" onClick={evaluate} disabled={evaluating || noPoliciesConfigured}>
                                <RefreshCw className={`mr-1.5 h-4 w-4 ${evaluating ? 'animate-spin' : ''}`} />
                                {evaluating ? 'Evaluating...' : 'Evaluate Now'}
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={5}>
                    <MetricCard
                        index={0}
                        title="Monitored Policies"
                        value={stats.monitored_policies}
                        subtitle="Active threshold rules"
                        icon={ShieldAlert}
                        color="indigo"
                        active={tab === 'policies'}
                        onClick={() => setTab('policies')}
                    />
                    <MetricCard
                        index={1}
                        title="Active Alerts"
                        value={stats.active_alerts}
                        subtitle="Unresolved stock shortages"
                        icon={Bell}
                        color="blue"
                        active={tab === 'alerts'}
                        onClick={() => setTab('alerts')}
                    />
                    <MetricCard
                        index={2}
                        title="Critical / Out"
                        value={stats.critical_alerts}
                        subtitle="Below safety or zero stock"
                        icon={AlertTriangle}
                        color="rose"
                    />
                    <MetricCard
                        index={3}
                        title="Low Stock"
                        value={stats.low_stock_alerts}
                        subtitle="Below minimum threshold"
                        icon={AlertTriangle}
                        color="amber"
                    />
                    <MetricCard
                        index={4}
                        title="Resolved History"
                        value={alertHistory.length}
                        subtitle="Replenished & closed alerts"
                        icon={CheckCircle2}
                        color="emerald"
                        active={tab === 'history'}
                        onClick={() => setTab('history')}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-1.5 border-b pb-2.5">
                    <Button size="sm" variant={tab === 'alerts' ? 'default' : 'ghost'} className="h-8 rounded-full px-3 text-xs" onClick={() => setTab('alerts')}>
                        Active Alerts ({activeAlerts.length})
                    </Button>
                    <Button size="sm" variant={tab === 'policies' ? 'default' : 'ghost'} className="h-8 rounded-full px-3 text-xs" onClick={() => setTab('policies')}>
                        Stock Policies ({policies.length})
                    </Button>
                    <Button size="sm" variant={tab === 'history' ? 'default' : 'ghost'} className="h-8 rounded-full px-3 text-xs" onClick={() => setTab('history')}>
                        Alert History ({alertHistory.length})
                    </Button>
                </div>

                {noPoliciesConfigured ? (
                    <EmptyState
                        icon={ShieldAlert}
                        title="Stock Monitoring Not Configured"
                        description="Zero alerts does not mean inventory is sufficient — configure product or warehouse minimum thresholds to activate low-stock monitoring."
                        action={
                            <div className="flex flex-wrap justify-center gap-2">
                                <Button onClick={() => setPolicyModalOpen(true)}>
                                    <Plus className="mr-1.5 h-4 w-4" /> Create Stock Policy
                                </Button>
                                <Button variant="outline" asChild>
                                    <Link href="/grocery/current-stock">
                                        <Boxes className="mr-1.5 h-4 w-4" /> View Current Stock
                                    </Link>
                                </Button>
                            </div>
                        }
                    />
                ) : tab === 'alerts' ? (
                    activeAlerts.length === 0 ? (
                        <EmptyState
                            icon={CheckCircle2}
                            title="No Active Shortages Detected"
                            description="All monitored stock policies are currently above their configured warning thresholds."
                            action={<Button variant="outline" onClick={evaluate}>Run Evaluation</Button>}
                        />
                    ) : (
                        <DataTable
                            tableId="grocery_low_stock_alerts"
                            columns={alertColumns}
                            data={activeAlerts}
                            getRowId={(r) => String(r.id)}
                            activeRowId={activeRowId}
                        />
                    )
                ) : tab === 'policies' ? (
                    <DataTable
                        tableId="grocery_stock_policies"
                        columns={policyColumns}
                        data={policies}
                        getRowId={(r) => String(r.id)}
                    />
                ) : alertHistory.length === 0 ? (
                    <EmptyState
                        icon={CheckCircle2}
                        title="No Resolved Alert History Yet"
                        description="Resolved alerts will appear here once active shortages are replenished."
                    />
                ) : (
                    <DataTable
                        tableId="grocery_low_stock_history"
                        columns={alertColumns}
                        data={alertHistory}
                        getRowId={(r) => String(r.id)}
                    />
                )}
            </div>

            {/* Create Stock Policy Modal */}
            <FinancialWorkspaceDialog
                open={policyModalOpen}
                onOpenChange={setPolicyModalOpen}
                title="Create Stock Monitoring Policy"
                subtitle="Set safety, minimum, reorder, and target stock thresholds."
                icon={<ShieldAlert className="h-5 w-5" />}
                footer={
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setPolicyModalOpen(false)}>Cancel</Button>
                        <Button type="submit" form="create-stock-policy-form" disabled={processing}>
                            {processing ? 'Saving...' : 'Save Policy'}
                        </Button>
                    </div>
                }
            >
                <form id="create-stock-policy-form" onSubmit={submitPolicy} className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Product Variant *</Label>
                        <Select value={data.variant_id} onValueChange={(v) => setData('variant_id', v)}>
                            <SelectTrigger><SelectValue placeholder="Select product variant" /></SelectTrigger>
                            <SelectContent>
                                {variants.map((v) => (
                                    <SelectItem key={v.id} value={String(v.id)}>
                                        {v.product?.name} — {v.sku} ({v.base_unit?.short_name || 'pcs'})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs">Scope Type *</Label>
                        <Select value={data.scope_type} onValueChange={(v) => setData('scope_type', v)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="business">Business-wide</SelectItem>
                                <SelectItem value="warehouse">Warehouse-specific</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {data.scope_type === 'warehouse' && (
                        <div className="space-y-1">
                            <Label className="text-xs">Warehouse *</Label>
                            <Select value={data.warehouse_id} onValueChange={(v) => setData('warehouse_id', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <div className="space-y-1">
                        <Label className="text-xs">Safety Stock (Critical)</Label>
                        <Input type="number" step="0.001" min="0" value={data.safety_stock} onChange={(e) => setData('safety_stock', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs">Minimum Stock (Low Alert)</Label>
                        <Input type="number" step="0.001" min="0" value={data.minimum_stock} onChange={(e) => setData('minimum_stock', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs">Reorder Point</Label>
                        <Input type="number" step="0.001" min="0" value={data.reorder_point} onChange={(e) => setData('reorder_point', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs">Target Stock (Replenishment)</Label>
                        <Input type="number" step="0.001" min="0" value={data.target_stock} onChange={(e) => setData('target_stock', e.target.value)} />
                    </div>
                    {errors.variant_id && <p className="text-xs text-destructive sm:col-span-2">{errors.variant_id}</p>}
                </form>
            </FinancialWorkspaceDialog>

            {/* Alert Details Modal */}
            <FinancialWorkspaceDialog
                open={Boolean(selectedAlert)}
                onOpenChange={(open) => !open && setSelectedAlert(null)}
                title={selectedAlert ? `${selectedAlert.variant?.product?.name || ''} — Alert` : ''}
                subtitle={selectedAlert ? `SKU: ${selectedAlert.variant?.sku || ''}` : ''}
                icon={<Bell className="h-5 w-5" />}
                footer={
                    <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex gap-2">
                            {selectedAlert?.variant && (
                                <>
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/current-stock?search=${encodeURIComponent(selectedAlert.variant.sku)}`}>
                                            <Boxes className="mr-1.5 h-4 w-4" /> Current Stock
                                        </Link>
                                    </Button>
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/stock-ledger?search=${encodeURIComponent(selectedAlert.variant.sku)}`}>
                                            <BookOpen className="mr-1.5 h-4 w-4" /> Stock Ledger
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </div>
                        <Button type="button" variant="outline" onClick={() => setSelectedAlert(null)}>Close</Button>
                    </div>
                }
            >
                {selectedAlert && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border p-4 text-xs sm:grid-cols-3">
                        <div><span className="text-muted-foreground">Eligible Stock:</span> <span className="font-mono font-semibold">{formatQuantity(selectedAlert.current_stock, selectedAlert.variant?.base_unit?.short_name)}</span></div>
                        <div><span className="text-muted-foreground">Threshold:</span> <span className="font-mono">{formatQuantity(selectedAlert.threshold_value, selectedAlert.variant?.base_unit?.short_name)}</span></div>
                        <div><span className="text-muted-foreground">Advisory Qty:</span> <span className="font-mono font-semibold text-indigo-600">{formatQuantity(selectedAlert.advisory_replenishment_qty ?? 0, selectedAlert.variant?.base_unit?.short_name)}</span></div>
                        <div><span className="text-muted-foreground">Severity:</span> <span className="capitalize font-semibold">{String(selectedAlert.severity).replace(/_/g, ' ')}</span></div>
                        <div><span className="text-muted-foreground">Status:</span> <span className="capitalize">{selectedAlert.status}</span></div>
                        <div><span className="text-muted-foreground">Last Evaluated:</span> <span>{selectedAlert.last_evaluated_at || '—'}</span></div>
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
