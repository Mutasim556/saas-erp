import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, Plus, RotateCcw, Search, Send, Undo2, Wallet } from 'lucide-react';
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

interface ReturnRow {
    id: number;
    return_number: string;
    return_date: string;
    return_reason: string;
    dispatch_status: string;
    settlement_status: string;
    expected_credit_amount: string;
    supplier?: { name: string };
    purchase_invoice?: { invoice_number: string };
}

interface Props {
    returns: { data: ReturnRow[] };
    summary: { total: number; dispatched: number; settled: number; expected_credit: string };
    filters: { search: string; status: string };
    postedInvoices?: Array<{ id: number; invoice_number: string }>;
}

export default function PurchaseReturnsIndex({ returns, summary, filters, postedInvoices = [] }: Props) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');

    const form = useForm({
        purchase_invoice_id: postedInvoices[0]?.id ? String(postedInvoices[0].id) : '',
        return_reason: 'damaged_during_delivery',
        quantity: '1',
    });

    const applyFilters = (nextSearch = search, nextStatus = status) => {
        router.get('/grocery/purchase-returns', { search: nextSearch, status: nextStatus }, { preserveState: true, replace: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/grocery/purchase-returns', { onSuccess: () => setOpen(false) });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Purchases', href: '/grocery/purchases' }, { title: 'Purchase Returns', href: '/grocery/purchase-returns' }]}>
            <Head title="Purchase Returns" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Purchase Returns"
                    description="Manage damaged, expired, or defective stock returns to suppliers and track credit settlements."
                    icon={Undo2}
                    accent="rose"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            ক্রয় ফেরত
                        </Badge>
                    }
                    actions={
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="gap-1.5 bg-rose-600 text-white hover:bg-rose-700" disabled={postedInvoices.length === 0}>
                                    <Plus className="h-4 w-4" /> New Purchase Return
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create Purchase Return</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={submit} className="space-y-3">
                                    <div className="space-y-1">
                                        <Label>Posted Purchase Invoice</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.purchase_invoice_id}
                                            onChange={(e) => form.setData('purchase_invoice_id', e.target.value)}
                                        >
                                            {postedInvoices.map((inv) => (
                                                <option key={inv.id} value={inv.id}>
                                                    {inv.invoice_number}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Return Reason</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.return_reason}
                                            onChange={(e) => form.setData('return_reason', e.target.value)}
                                        >
                                            <option value="damaged_during_delivery">Damaged During Delivery</option>
                                            <option value="expired_product">Expired Product</option>
                                            <option value="manufacturing_defect">Manufacturing Defect</option>
                                            <option value="wrong_product">Wrong Product</option>
                                            <option value="excess_delivery">Excess Delivery</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Return Quantity</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            value={form.data.quantity}
                                            onChange={(e) => form.setData('quantity', e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" disabled={form.processing} className="w-full">
                                        Save Return Draft
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Returns" value={summary.total} subtitle="All return notes" icon={Undo2} color="rose" />
                    <StatCard title="Dispatched" value={summary.dispatched} subtitle="Sent back to vendor" icon={Send} color="blue" />
                    <StatCard title="Settled" value={summary.settled} subtitle="Credit/replacement closed" icon={CheckCircle2} color="emerald" />
                    <StatCard
                        title="Expected Credit"
                        value={`৳ ${Number(summary.expected_credit || 0).toFixed(2)}`}
                        subtitle="Receivable supplier credit"
                        icon={Wallet}
                        color="indigo"
                    />
                </div>

                <ErpFilterBar>
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search Return #..."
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
                            <option value="">All Dispatch Statuses</option>
                            <option value="not_dispatched">Not Dispatched</option>
                            <option value="dispatched">Dispatched</option>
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
                    title={`Purchase Returns (${returns.data.length})`}
                    description="Dispatch drafted returns to adjust stock and post supplier credit adjustments."
                    icon={Undo2}
                    accent="rose"
                    contentClassName="p-0"
                >
                    {returns.data.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={Undo2}
                                title="No purchase returns yet"
                                description="Purchase returns track damaged, expired, or incorrect items returned to suppliers."
                                action={
                                    postedInvoices.length > 0 ? (
                                        <Button size="sm" onClick={() => setOpen(true)}>
                                            <Plus className="mr-1.5 h-4 w-4" /> Create First Return
                                        </Button>
                                    ) : undefined
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Return #</th>
                                        <th className="px-4 py-3 font-medium">Invoice #</th>
                                        <th className="px-4 py-3 font-medium">Supplier</th>
                                        <th className="px-4 py-3 font-medium">Reason</th>
                                        <th className="px-4 py-3 font-medium">Dispatch</th>
                                        <th className="px-4 py-3 font-medium">Settlement</th>
                                        <th className="px-4 py-3 text-right font-medium">Expected Credit</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {returns.data.map((r) => (
                                        <tr key={r.id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 font-mono text-xs font-semibold">{r.return_number}</td>
                                            <td className="px-4 py-3 font-mono text-xs">{r.purchase_invoice?.invoice_number ?? '-'}</td>
                                            <td className="px-4 py-3 font-medium">{r.supplier?.name ?? '-'}</td>
                                            <td className="px-4 py-3 capitalize text-muted-foreground">{r.return_reason.replace(/_/g, ' ')}</td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    className={
                                                        r.dispatch_status === 'dispatched'
                                                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 capitalize'
                                                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 capitalize'
                                                    }
                                                >
                                                    {r.dispatch_status.replace(/_/g, ' ')}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge variant="secondary" className="capitalize">
                                                    {r.settlement_status.replace(/_/g, ' ')}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                                ৳ {Number(r.expected_credit_amount || 0).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {r.dispatch_status === 'not_dispatched' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/grocery/purchase-returns/${r.id}/dispatch`)}
                                                    >
                                                        Dispatch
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
