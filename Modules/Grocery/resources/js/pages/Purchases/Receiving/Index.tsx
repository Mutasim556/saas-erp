import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock, PackageCheck, Plus, RotateCcw, Search } from 'lucide-react';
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

interface ReceiptRow {
    id: number;
    receipt_number: string;
    receipt_date: string;
    status: string;
    delivery_challan_number?: string;
    purchase_order?: { order_number: string };
}

interface Props {
    receipts: { data: ReceiptRow[] };
    summary: { total: number; draft: number; posted: number };
    filters: { search: string; status: string };
    purchaseOrders: Array<{ id: number; order_number: string }>;
}

export default function GoodsReceivingIndex({ receipts, summary, filters, purchaseOrders }: Props) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');

    const form = useForm({
        purchase_order_id: purchaseOrders[0]?.id ? String(purchaseOrders[0].id) : '',
        delivered_quantity: '10',
        accepted_quantity: '10',
        rejected_quantity: '0',
        delivery_challan_number: '',
    });

    const applyFilters = (nextSearch = search, nextStatus = status) => {
        router.get('/grocery/goods-receiving', { search: nextSearch, status: nextStatus }, { preserveState: true, replace: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/grocery/goods-receiving', { onSuccess: () => setOpen(false) });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Purchases', href: '/grocery/purchases' }, { title: 'Goods Receiving', href: '/grocery/goods-receiving' }]}>
            <Head title="Goods Receiving" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Goods Receiving"
                    description="Record physical deliveries (GRN) against approved purchase orders and post accepted stock."
                    icon={PackageCheck}
                    accent="teal"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            পণ্য গ্রহণ
                        </Badge>
                    }
                    actions={
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="gap-1.5 bg-teal-600 text-white hover:bg-teal-700">
                                    <Plus className="h-4 w-4" /> New Goods Receipt
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create Goods Receipt</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={submit} className="space-y-3">
                                    <div className="space-y-1">
                                        <Label>Purchase Order</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.purchase_order_id}
                                            onChange={(e) => form.setData('purchase_order_id', e.target.value)}
                                        >
                                            {purchaseOrders.map((po) => (
                                                <option key={po.id} value={po.id}>
                                                    {po.order_number}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Delivery Challan #</Label>
                                        <Input
                                            value={form.data.delivery_challan_number}
                                            onChange={(e) => form.setData('delivery_challan_number', e.target.value)}
                                            placeholder="Optional challan ref"
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1">
                                            <Label>Delivered</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                value={form.data.delivered_quantity}
                                                onChange={(e) => form.setData('delivered_quantity', e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Accepted</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={form.data.accepted_quantity}
                                                onChange={(e) => form.setData('accepted_quantity', e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Rejected</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={form.data.rejected_quantity}
                                                onChange={(e) => form.setData('rejected_quantity', e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <Button type="submit" disabled={form.processing} className="w-full">
                                        Save Receipt Draft
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <StatCard title="Total Receipts" value={summary.total} subtitle="All GRNs" icon={PackageCheck} color="indigo" />
                    <StatCard title="Drafts" value={summary.draft} subtitle="Pending inspection" icon={Clock} color="amber" />
                    <StatCard title="Posted Receipts" value={summary.posted} subtitle="Committed to stock" icon={CheckCircle2} color="emerald" />
                </div>

                <ErpFilterBar>
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search GRN #..."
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
                            <option value="posted">Posted</option>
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
                    title={`Goods Receipts (${receipts.data.length})`}
                    description="Post draft GRNs to update warehouse stock balances."
                    icon={PackageCheck}
                    accent="teal"
                    contentClassName="p-0"
                >
                    {receipts.data.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={PackageCheck}
                                title="No goods receipts yet"
                                description="Goods Received Notes (GRN) record physical deliveries against Purchase Orders."
                                action={
                                    <Button size="sm" onClick={() => setOpen(true)}>
                                        <Plus className="mr-1.5 h-4 w-4" /> Create First Goods Receipt
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">GRN #</th>
                                        <th className="px-4 py-3 font-medium">PO #</th>
                                        <th className="px-4 py-3 font-medium">Challan #</th>
                                        <th className="px-4 py-3 font-medium">Date</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {receipts.data.map((r) => (
                                        <tr key={r.id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 font-mono text-xs font-semibold">{r.receipt_number}</td>
                                            <td className="px-4 py-3 font-mono text-xs">{r.purchase_order?.order_number ?? '-'}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{r.delivery_challan_number ?? '-'}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{r.receipt_date}</td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    className={
                                                        r.status === 'posted'
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 capitalize'
                                                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 capitalize'
                                                    }
                                                >
                                                    {r.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {r.status === 'draft' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/grocery/goods-receiving/${r.id}/post`)}
                                                    >
                                                        Post Receipt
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
