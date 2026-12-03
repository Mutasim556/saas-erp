import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { AlertTriangle, ArrowLeft, Plus, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import AppLayout from '@/layouts/app-layout';

interface Props {
    warehouses: Array<{ id: number; name: string; shop_id?: number | null }>;
    shops: Array<{ id: number; name: string }>;
    variants: Array<{
        id: number;
        sku: string;
        name: string;
        product?: { id: number; name: string; name_bn?: string | null } | null;
        base_unit?: { id: number; short_name: string } | null;
    }>;
    reasons: Array<{ id: number; name: string; name_bn?: string | null }>;
}

export default function DamagedStockCreate({ warehouses, variants, reasons }: Props) {
    const [warehouseId, setWarehouseId] = useState<string>(warehouses[0] ? String(warehouses[0].id) : '');
    const [sourceType, setSourceType] = useState('warehouse_storage');
    const [notes, setNotes] = useState('');
    const [lines, setLines] = useState<Array<{ variant_id: string; entered_quantity: string; severity: string; damage_reason_id: string }>>([
        { variant_id: '', entered_quantity: '1', severity: 'moderate', damage_reason_id: '' },
    ]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const addLine = () => {
        setLines((prev) => [...prev, { variant_id: '', entered_quantity: '1', severity: 'moderate', damage_reason_id: '' }]);
    };

    const removeLine = (idx: number) => {
        setLines((prev) => prev.filter((_, i) => i !== idx));
    };

    const submit = async (quarantineImmediately: boolean) => {
        setBusy(true);
        setError(null);
        try {
            await axios.post('/grocery/damaged-stock', {
                warehouse_id: Number(warehouseId),
                source_type: sourceType,
                notes: notes || null,
                quarantine_immediately: quarantineImmediately,
                idempotency_key: `dmg-${Date.now()}`,
                lines: lines.map((l) => ({
                    variant_id: Number(l.variant_id),
                    entered_quantity: Number(l.entered_quantity),
                    severity: l.severity,
                    damage_reason_id: l.damage_reason_id ? Number(l.damage_reason_id) : null,
                })),
            });
            router.visit('/grocery/damaged-stock');
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to save damage report.');
        } finally {
            setBusy(false);
        }
    };

    const canSubmit = Boolean(warehouseId) && lines.length > 0 && lines.every((l) => Boolean(l.variant_id) && Number(l.entered_quantity) > 0);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Damaged Stock', href: '/grocery/damaged-stock' },
                { title: 'Report Damage', href: '/grocery/damaged-stock/create' },
            ]}
        >
            <Head title="Report Damaged Stock" />

            <div className="flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
                <PageHeader
                    title="Report Damaged Stock"
                    description="Create a draft damage report or immediately quarantine damaged stock from saleable inventory."
                    icon={ShieldAlert}
                    accent="rose"
                    actions={
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href="/grocery/damaged-stock">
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
                        <ErpSectionCard title="1. Report Context" description="Select warehouse, damage source, and general remarks.">
                            <div className="grid gap-4 sm:grid-cols-2">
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
                                    <Label>Damage Source</Label>
                                    <select
                                        value={sourceType}
                                        onChange={(e) => setSourceType(e.target.value)}
                                        className="mt-1 h-9 w-full rounded-md border bg-background px-2.5 text-xs"
                                    >
                                        <option value="warehouse_storage">Warehouse Storage</option>
                                        <option value="pos_sales_floor">POS Sales Floor</option>
                                        <option value="purchase_receiving">Purchase Receiving</option>
                                        <option value="sales_return">Sales Return</option>
                                        <option value="transfer_receiving">Transfer Receiving</option>
                                        <option value="internal_handling">Internal Handling</option>
                                    </select>
                                </div>
                            </div>
                            <div className="mt-3">
                                <Label>General Notes</Label>
                                <textarea
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Describe how the damage occurred..."
                                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-xs"
                                />
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard title="2. Damaged Product Lines" description="Add one or more damaged products.">
                            <div className="space-y-3">
                                {lines.map((line, idx) => (
                                    <div key={idx} className="grid gap-2.5 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] items-end">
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
                                            <Label className="text-[11px]">Severity</Label>
                                            <select
                                                value={line.severity}
                                                onChange={(e) => {
                                                    const next = [...lines];
                                                    next[idx].severity = e.target.value;
                                                    setLines(next);
                                                }}
                                                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs"
                                            >
                                                <option value="minor">Minor</option>
                                                <option value="moderate">Moderate</option>
                                                <option value="severe">Severe</option>
                                                <option value="unrecoverable">Unrecoverable</option>
                                            </select>
                                        </div>
                                        <div>
                                            <Label className="text-[11px]">Reason</Label>
                                            <select
                                                value={line.damage_reason_id}
                                                onChange={(e) => {
                                                    const next = [...lines];
                                                    next[idx].damage_reason_id = e.target.value;
                                                    setLines(next);
                                                }}
                                                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs"
                                            >
                                                <option value="">General</option>
                                                {reasons.map((r) => (
                                                    <option key={r.id} value={String(r.id)}>{r.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        {lines.length > 1 && (
                                            <Button type="button" size="sm" variant="ghost" className="h-9 text-rose-600" onClick={() => removeLine(idx)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                                <Button type="button" size="sm" variant="outline" onClick={addLine}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Product Line
                                </Button>
                            </div>
                        </ErpSectionCard>
                    </div>

                    <div>
                        <ErpSectionCard title="Impact Summary" description="Metadata & quarantine rules">
                            <div className="space-y-2.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Product Lines</span>
                                    <strong className="font-mono">{lines.length}</strong>
                                </div>
                                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300">
                                    <div className="font-semibold flex items-center gap-1.5">
                                        <AlertTriangle className="h-4 w-4 shrink-0" />
                                        Quarantine vs Draft
                                    </div>
                                    <p className="mt-1 text-[11px]">
                                        Saving a draft creates no stock movement. Reporting & Quarantining moves damaged quantities from saleable stock into restricted damaged stock while preserving total physical inventory.
                                    </p>
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                    <Button type="button" variant="outline" size="sm" asChild>
                        <Link href="/grocery/damaged-stock">Cancel</Link>
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="outline" disabled={!canSubmit || busy} onClick={() => void submit(false)}>
                            <Save className="mr-1.5 h-3.5 w-3.5" /> Save Draft
                        </Button>
                        <Button type="button" size="sm" disabled={!canSubmit || busy} onClick={() => void submit(true)} className="bg-orange-600 text-white hover:bg-orange-700">
                            <ShieldAlert className="mr-1.5 h-3.5 w-3.5" /> Report & Quarantine
                        </Button>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
