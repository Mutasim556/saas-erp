import { Head, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    ClipboardList,
    Clock,
    FileCheck2,
    PackageCheck,
    Plus,
    RotateCcw,
    Search,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';

interface OrderRow {
    id: number;
    order_number: string;
    order_date: string;
    document_status: string;
    receiving_status: string;
    estimated_merchandise_total: string;
    supplier?: { name: string; supplier_code: string };
    receiving_warehouse?: { name: string };
}

interface Props {
    orders: { data: OrderRow[] };
    summary: { total: number; draft: number; approved: number; partially_received: number; open_value: string };
    filters: { search: string; status: string };
    suppliers: Array<{ id: number; name: string; supplier_code: string }>;
    warehouses: Array<{ id: number; name: string }>;
    variants: Array<{ id: number; sku: string; name: string; product?: { name: string } }>;
}

const docStatusBadge = (status: string) => {
    switch (status) {
        case 'approved':
        case 'issued':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 capitalize">{status.replace('_', ' ')}</Badge>;
        case 'pending_approval':
        case 'draft':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 capitalize">{status.replace('_', ' ')}</Badge>;
        case 'cancelled':
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 capitalize">{status}</Badge>;
        default:
            return <Badge variant="secondary" className="capitalize">{status.replace('_', ' ')}</Badge>;
    }
};

export default function PurchaseOrdersIndex({ orders, summary, filters, suppliers, warehouses, variants }: Props) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');

    const form = useForm({
        supplier_id: suppliers[0]?.id ? String(suppliers[0].id) : '',
        receiving_warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
        quantity: '10',
        unit_price: '100',
    });

    const applyFilters = (nextSearch = search, nextStatus = status) => {
        router.get('/grocery/purchase-orders', { search: nextSearch, status: nextStatus }, { preserveState: true, replace: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/grocery/purchase-orders', {
            onSuccess: () => setOpen(false),
        });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Purchases', href: '/grocery/purchases' }, { title: 'Purchase Orders', href: '/grocery/purchase-orders' }]}>
            <Head title="Purchase Orders" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Purchase Orders"
                    description="Issue supplier purchase orders, track approval workflows, and monitor receiving progress."
                    icon={ClipboardList}
                    accent="indigo"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            ক্রয় আদেশ
                        </Badge>
                    }
                    actions={
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700">
                                    <Plus className="h-4 w-4" /> New Purchase Order
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create Purchase Order</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={submit} className="space-y-3">
                                    <div className="space-y-1">
                                        <Label>Supplier</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.supplier_id}
                                            onChange={(e) => form.setData('supplier_id', e.target.value)}
                                        >
                                            {suppliers.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.supplier_code} — {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Receiving Warehouse</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.receiving_warehouse_id}
                                            onChange={(e) => form.setData('receiving_warehouse_id', e.target.value)}
                                        >
                                            {warehouses.map((w) => (
                                                <option key={w.id} value={w.id}>
                                                    {w.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Product Variant</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.variant_id}
                                            onChange={(e) => form.setData('variant_id', e.target.value)}
                                        >
                                            {variants.map((v) => (
                                                <option key={v.id} value={v.id}>
                                                    {v.sku} — {v.product?.name ?? v.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label>Quantity</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                value={form.data.quantity}
                                                onChange={(e) => form.setData('quantity', e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Estimated Rate (BDT)</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={form.data.unit_price}
                                                onChange={(e) => form.setData('unit_price', e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <Button type="submit" disabled={form.processing} className="w-full">
                                        Save Draft Order
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <StatCard title="Total Orders" value={summary.total} subtitle="All POs" icon={ClipboardList} color="indigo" />
                    <StatCard title="Drafts" value={summary.draft} subtitle="Pending submission" icon={Clock} color="amber" />
                    <StatCard title="Approved / Issued" value={summary.approved} subtitle="Ready for receiving" icon={FileCheck2} color="blue" />
                    <StatCard title="Partially Received" value={summary.partially_received} subtitle="In progress GRNs" icon={PackageCheck} color="violet" />
                    <StatCard
                        title="Open Order Value"
                        value={`৳ ${Number(summary.open_value || 0).toFixed(2)}`}
                        subtitle="Estimated commitment"
                        icon={Wallet}
                        color="emerald"
                    />
                </div>

                <ErpFilterBar>
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search PO #..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                            />
                        </div>
                        <select
                            className="h-9 rounded-md border bg-background px-3 text-sm"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters(search, e.target.value);
                            }}
                        >
                            <option value="">All Statuses</option>
                            <option value="draft">Draft</option>
                            <option value="pending_approval">Pending Approval</option>
                            <option value="approved">Approved</option>
                            <option value="issued">Issued</option>
                            <option value="closed">Closed</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" onClick={() => applyFilters()}>
                            Filter
                        </Button>
                        {(search || status) && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={() => {
                                    setSearch('');
                                    setStatus('');
                                    applyFilters('', '');
                                }}
                                title="Reset filters"
                            >
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </ErpFilterBar>

                <ErpSectionCard
                    title={`Purchase Orders (${orders.data.length})`}
                    description="Approve draft purchase orders or close fulfilled commitments."
                    icon={ClipboardList}
                    accent="indigo"
                    contentClassName="p-0"
                >
                    {orders.data.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={ClipboardList}
                                title="No purchase orders yet"
                                description="Create your first purchase order to track supplier deliveries and receiving."
                                action={
                                    <Button size="sm" onClick={() => setOpen(true)}>
                                        <Plus className="mr-1.5 h-4 w-4" /> Create First Purchase Order
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Order #</th>
                                        <th className="px-4 py-3 font-medium">Supplier</th>
                                        <th className="px-4 py-3 font-medium">Warehouse</th>
                                        <th className="px-4 py-3 font-medium">Date</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 font-medium">Receiving</th>
                                        <th className="px-4 py-3 text-right font-medium">Estimated Total</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {orders.data.map((o) => (
                                        <tr key={o.id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 font-mono text-xs font-semibold">{o.order_number}</td>
                                            <td className="px-4 py-3 font-medium">{o.supplier?.name ?? '-'}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{o.receiving_warehouse?.name ?? '-'}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{o.order_date}</td>
                                            <td className="px-4 py-3">{docStatusBadge(o.document_status)}</td>
                                            <td className="px-4 py-3">
                                                <Badge variant="secondary" className="capitalize">
                                                    {o.receiving_status.replace('_', ' ')}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                                ৳ {Number(o.estimated_merchandise_total || 0).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right space-x-1">
                                                {(o.document_status === 'draft' || o.document_status === 'pending_approval') && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="gap-1"
                                                        onClick={() => router.post(`/grocery/purchase-orders/${o.id}/approve`)}
                                                    >
                                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Approve
                                                    </Button>
                                                )}
                                                {o.document_status !== 'closed' && o.document_status !== 'cancelled' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => router.post(`/grocery/purchase-orders/${o.id}/close`)}
                                                    >
                                                        Close
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
