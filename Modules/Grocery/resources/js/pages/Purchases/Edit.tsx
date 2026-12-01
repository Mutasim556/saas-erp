import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, FileText, Save, ShoppingBag } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    invoice: any;
    suppliers: { id: number; name: string; supplier_code: string }[];
    shops?: { id: number; name: string }[];
    warehouses: { id: number; name: string; code?: string }[];
}

export default function PurchaseEdit({ invoice, suppliers, shops = [], warehouses }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Purchase List', href: '/grocery/purchases' },
        { title: invoice.invoice_number, href: `/grocery/purchases/${invoice.id}` },
        { title: 'Edit', href: `/grocery/purchases/${invoice.id}/edit` },
    ];

    const { data, setData, put, processing } = useForm({
        supplier_id: String(invoice.supplier_id),
        supplier_invoice_number: invoice.supplier_invoice_number ?? '',
        purchasing_shop_id: invoice.purchasing_shop_id ? String(invoice.purchasing_shop_id) : '',
        receiving_warehouse_id: String(invoice.receiving_warehouse_id),
        invoice_date: invoice.invoice_date ? invoice.invoice_date.slice(0, 10) : '',
        due_date: invoice.due_date ? invoice.due_date.slice(0, 10) : '',
        payment_arrangement: invoice.payment_arrangement ?? 'credit',
        notes: invoice.notes ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/purchases/${invoice.id}`);
    };

    const selectedSupplier = suppliers.find((s) => String(s.id) === data.supplier_id);
    const selectedWarehouse = warehouses.find((w) => String(w.id) === data.receiving_warehouse_id);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${invoice.invoice_number}`} />

            <form onSubmit={submit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={`Edit Draft ${invoice.invoice_number}`}
                    description="Update supplier, receiving warehouse, purchasing shop, dates, and payment terms for this draft invoice."
                    icon={ShoppingBag}
                    accent="amber"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs uppercase">
                            {invoice.document_status}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" type="button" asChild>
                                <Link href={`/grocery/purchases/${invoice.id}`}>
                                    <ArrowLeft className="mr-2 h-4 w-4" />
                                    Cancel
                                </Link>
                            </Button>
                            <Button type="submit" size="sm" disabled={processing} className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Save className="mr-2 h-4 w-4" />
                                {processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </>
                    }
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <ErpSectionCard
                            title="Supplier & Invoice Information"
                            description="Header metadata for this editable purchase draft."
                            icon={FileText}
                            accent="amber"
                        >
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Supplier *</Label>
                                    <Select value={data.supplier_id} onValueChange={(v) => setData('supplier_id', v)}>
                                        <SelectTrigger className="h-[42px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {suppliers.map((s) => (
                                                <SelectItem key={s.id} value={String(s.id)}>
                                                    {s.name} ({s.supplier_code})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Receiving Warehouse *</Label>
                                    <Select value={data.receiving_warehouse_id} onValueChange={(v) => setData('receiving_warehouse_id', v)}>
                                        <SelectTrigger className="h-[42px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {warehouses.map((w) => (
                                                <SelectItem key={w.id} value={String(w.id)}>
                                                    {w.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                {shops.length > 0 && (
                                    <div className="space-y-1.5">
                                        <Label>Purchasing Shop</Label>
                                        <Select
                                            value={data.purchasing_shop_id || 'none'}
                                            onValueChange={(v) => setData('purchasing_shop_id', v === 'none' ? '' : v)}
                                        >
                                            <SelectTrigger className="h-[42px]">
                                                <SelectValue placeholder="Optional shop" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">Business-wide / Unassigned</SelectItem>
                                                {shops.map((sh) => (
                                                    <SelectItem key={sh.id} value={String(sh.id)}>
                                                        {sh.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <div className="space-y-1.5">
                                    <Label>Supplier Invoice #</Label>
                                    <Input
                                        className="h-[42px]"
                                        value={data.supplier_invoice_number}
                                        onChange={(e) => setData('supplier_invoice_number', e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Invoice Date *</Label>
                                    <Input
                                        type="date"
                                        className="h-[42px]"
                                        value={data.invoice_date}
                                        onChange={(e) => setData('invoice_date', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Due Date (Optional)</Label>
                                    <Input
                                        type="date"
                                        className="h-[42px]"
                                        value={data.due_date}
                                        onChange={(e) => setData('due_date', e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label>Payment Arrangement</Label>
                                    <Select value={data.payment_arrangement} onValueChange={(v) => setData('payment_arrangement', v)}>
                                        <SelectTrigger className="h-[42px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="cash">Cash</SelectItem>
                                            <SelectItem value="credit">Credit</SelectItem>
                                            <SelectItem value="partial">Partial</SelectItem>
                                            <SelectItem value="advance_application">Advance Application</SelectItem>
                                            <SelectItem value="negotiated">Negotiated</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label>Notes</Label>
                                    <textarea
                                        rows={3}
                                        className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                    />
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>

                    <aside className="lg:col-span-4">
                        <ErpSectionCard
                            title="Draft Summary"
                            description="Current invoice context"
                            icon={ShoppingBag}
                            accent="indigo"
                        >
                            <div className="space-y-2.5 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Invoice #</span>
                                    <span className="font-mono font-semibold">{invoice.invoice_number}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Supplier</span>
                                    <span className="font-medium">{selectedSupplier?.name ?? '—'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Warehouse</span>
                                    <span className="font-medium">{selectedWarehouse?.name ?? '—'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Payment</span>
                                    <Badge variant="outline" className="capitalize">
                                        {data.payment_arrangement.replace('_', ' ')}
                                    </Badge>
                                </div>
                                <p className="mt-3 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                                    Line items, unit conversions, discounts, and landed cost expenses are managed on the Purchase Details page before posting.
                                </p>
                            </div>
                        </ErpSectionCard>
                    </aside>
                </div>
            </form>
        </AppLayout>
    );
}
