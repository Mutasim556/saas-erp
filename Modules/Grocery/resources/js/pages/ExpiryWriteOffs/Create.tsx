import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { ArrowLeft, CalendarClock, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import AppLayout from '@/layouts/app-layout';

interface Props {
    warehouses: Array<{ id: number; name: string }>;
    variants: Array<{
        id: number;
        sku: string;
        name: string;
        product?: { id: number; name: string; name_bn?: string | null } | null;
        base_unit?: { id: number; short_name: string } | null;
    }>;
}

export default function ExpiryWriteOffCreate({ warehouses, variants }: Props) {
    const [warehouseId, setWarehouseId] = useState<string>(warehouses[0] ? String(warehouses[0].id) : '');
    const [disposalMethod, setDisposalMethod] = useState('Municipal Disposal');
    const [disposalLocation, setDisposalLocation] = useState('');
    const [notes, setNotes] = useState('');
    const [lines, setLines] = useState<Array<{ variant_id: string; entered_quantity: string; reason: string }>>([
        { variant_id: '', entered_quantity: '1', reason: 'expired_in_storage' },
    ]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await axios.post('/grocery/expiry-write-offs', {
                warehouse_id: Number(warehouseId),
                disposal_method: disposalMethod || null,
                disposal_location: disposalLocation || null,
                notes: notes || null,
                idempotency_key: `ewo-${Date.now()}`,
                lines: lines.map((l) => ({
                    variant_id: Number(l.variant_id),
                    entered_quantity: Number(l.entered_quantity),
                    reason: l.reason,
                })),
            });
            router.visit('/grocery/expiry-write-offs');
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to create expiry write-off request.');
        } finally {
            setBusy(false);
        }
    };

    const canSubmit = Boolean(warehouseId) && lines.length > 0 && lines.every((l) => Boolean(l.variant_id) && Number(l.entered_quantity) > 0);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expired Stock & Write-offs', href: '/grocery/expiry-write-offs' },
                { title: 'New Write-off Request', href: '/grocery/expiry-write-offs/create' },
            ]}
        >
            <Head title="New Expiry Write-off Request" />

            <form onSubmit={submit} className="flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
                <PageHeader
                    title="New Expiry Write-off Request"
                    description="Create a non-posting expiry write-off request for approval, supplier return, or authorized disposal."
                    icon={CalendarClock}
                    accent="rose"
                    actions={
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href="/grocery/expiry-write-offs">
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
                            </Link>
                        </Button>
                    }
                />

                {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                        {error}
                    </div>
                )}

                <div className="grid gap-5 lg:grid-cols-[1.8fr_1fr]">
                    <div className="space-y-4">
                        <ErpSectionCard title="1. Request & Disposal Details" description="Warehouse and planned disposal information.">
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label>Warehouse *</Label>
                                    <SearchableSelect
                                        value={warehouseId}
                                        onValueChange={setWarehouseId}
                                        placeholder="Select warehouse..."
                                        className="mt-1"
                                        options={warehouses.map((w) => ({ value: String(w.id), label: w.name }))}
                                    />
                                </div>
                                <div>
                                    <Label>Disposal Method</Label>
                                    <Input value={disposalMethod} onChange={(e) => setDisposalMethod(e.target.value)} className="mt-1 h-9 text-xs" />
                                </div>
                                <div>
                                    <Label>Disposal Location</Label>
                                    <Input value={disposalLocation} onChange={(e) => setDisposalLocation(e.target.value)} placeholder="e.g. Quarantine Zone B" className="mt-1 h-9 text-xs" />
                                </div>
                            </div>
                            <div className="mt-3">
                                <Label>Notes</Label>
                                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-xs" />
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard title="2. Expired Product Lines" description="Add expired products and quantities.">
                            <div className="space-y-3">
                                {lines.map((line, idx) => (
                                    <div key={idx} className="grid gap-2.5 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[2fr_1fr_1fr_auto] items-end">
                                        <div>
                                            <Label className="text-[11px]">Product / Variant *</Label>
                                            <SearchableSelect
                                                value={line.variant_id}
                                                onValueChange={(val) => {
                                                    const next = [...lines];
                                                    next[idx].variant_id = val;
                                                    setLines(next);
                                                }}
                                                placeholder="Search product, বাংলা, SKU..."
                                                className="mt-1"
                                                options={variants.map((v) => ({
                                                    value: String(v.id),
                                                    label: `${v.product?.name ?? ''} (${v.sku})`,
                                                    sublabel: `${v.product?.name_bn ? `${v.product.name_bn} · ` : ''}Unit: ${v.base_unit?.short_name ?? ''}`,
                                                    keywords: `${v.product?.name ?? ''} ${v.product?.name_bn ?? ''} ${v.sku}`,
                                                }))}
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-[11px]">Quantity *</Label>
                                            <Input
                                                type="number"
                                                step="0.001"
                                                min="0.001"
                                                value={line.entered_quantity}
                                                onChange={(e) => {
                                                    const next = [...lines];
                                                    next[idx].entered_quantity = e.target.value;
                                                    setLines(next);
                                                }}
                                                className="mt-1 h-9 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-[11px]">Reason</Label>
                                            <select
                                                value={line.reason}
                                                onChange={(e) => {
                                                    const next = [...lines];
                                                    next[idx].reason = e.target.value;
                                                    setLines(next);
                                                }}
                                                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs"
                                            >
                                                <option value="expired_in_storage">Expired in Storage</option>
                                                <option value="expired_on_sales_floor">Expired on Sales Floor</option>
                                                <option value="unsold_expired_inventory">Unsold Expired Inventory</option>
                                                <option value="supplier_return_unavailable">Supplier Return Unavailable</option>
                                            </select>
                                        </div>
                                        {lines.length > 1 && (
                                            <Button type="button" size="sm" variant="ghost" className="h-9 text-rose-600" onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                                <Button type="button" size="sm" variant="outline" onClick={() => setLines((p) => [...p, { variant_id: '', entered_quantity: '1', reason: 'expired_in_storage' }])}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Product Line
                                </Button>
                            </div>
                        </ErpSectionCard>
                    </div>

                    <div>
                        <ErpSectionCard title="Request Summary" description="Non-posting draft">
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Lines</span>
                                    <strong className="font-mono">{lines.length}</strong>
                                </div>
                                <div className="text-muted-foreground">
                                    Creating a request does not deduct inventory until approved and posted.
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                    <Button type="button" variant="outline" size="sm" asChild>
                        <Link href="/grocery/expiry-write-offs">Cancel</Link>
                    </Button>
                    <Button type="submit" size="sm" disabled={!canSubmit || busy} className="bg-rose-600 text-white hover:bg-rose-700">
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        {busy ? 'Saving...' : 'Save Write-off Request'}
                    </Button>
                </div>
            </form>
        </AppLayout>
    );
}
