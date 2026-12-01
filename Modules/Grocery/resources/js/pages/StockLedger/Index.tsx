import { Head, Link, router } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Download, Filter, Printer, RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface LedgerRow {
    id: number;
    occurred_at: string | null;
    created_at: string | null;
    movement_type_label: string;
    direction: string;
    warehouse_name: string;
    quantity: string;
    unit_short_name: string;
    stock_in: string;
    stock_out: string;
    running_balance: string;
    source_type: string | null;
    source_id: number | null;
    source_url: string | null;
    actor_name: string;
}

interface Props {
    ledger: {
        opening_balance: string;
        total_in: string;
        total_out: string;
        closing_balance: string;
        rows: LedgerRow[];
        date_from: string;
        date_to: string;
        date_basis: string;
    };
    variants: { id: number; sku: string; name: string; product_name: string; base_unit: string }[];
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string }[];
    batches: { id: number; batch_code: string; variant_id: number }[];
    movementTypes: { value: string; label: string }[];
    filters: {
        variant_id: string;
        shop_id: string;
        warehouse_id: string;
        batch_id: string;
        date_from: string;
        date_to: string;
        date_basis: string;
        movement_type: string;
        direction: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Ledger', href: '/grocery/stock-ledger' },
];

export default function StockLedgerIndex({
    ledger,
    variants,
    shops,
    warehouses,
    batches,
    movementTypes,
    filters,
}: Props) {
    const [variantId, setVariantId] = useState(filters.variant_id);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [batchId, setBatchId] = useState(filters.batch_id);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [dateBasis, setDateBasis] = useState(filters.date_basis);
    const [movementType, setMovementType] = useState(filters.movement_type);

    const selectedVariant = variants.find((v) => String(v.id) === variantId);
    const unit = selectedVariant?.base_unit ?? '';

    const applyFilters = () => {
        router.get(
            '/grocery/stock-ledger',
            {
                variant_id: variantId || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                batch_id: batchId !== 'all' ? batchId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                date_basis: dateBasis,
                movement_type: movementType !== 'all' ? movementType : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        const firstId = variants[0]?.id ? String(variants[0].id) : '';
        setVariantId(firstId);
        setWarehouseId('all');
        setBatchId('all');
        setMovementType('all');
        setDateBasis('occurred_at');
        router.get('/grocery/stock-ledger', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Ledger" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Stock Ledger</h1>
                        <p className="text-sm text-muted-foreground">
                            Historical inventory statement with opening, running, and closing balances.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => window.print()}>
                            <Printer className="mr-2 h-4 w-4" />
                            Print Statement
                        </Button>
                        <Button variant="outline" asChild>
                            <a
                                href={`/grocery/stock-ledger/export?variant_id=${variantId}&warehouse_id=${warehouseId}&batch_id=${batchId}&date_from=${dateFrom}&date_to=${dateTo}&date_basis=${dateBasis}&movement_type=${movementType}`}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                                Opening Balance
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {ledger.opening_balance} {unit}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                Total Stock In
                            </CardTitle>
                            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                +{ledger.total_in} {unit}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-rose-600 dark:text-rose-400">
                                Total Stock Out
                            </CardTitle>
                            <ArrowUpRight className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                -{ledger.total_out} {unit}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-teal-600 dark:text-teal-400">
                                Closing Balance
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {ledger.closing_balance} {unit}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="print:hidden">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Ledger Scope & Filters
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <Select value={variantId} onValueChange={setVariantId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select Variant" />
                            </SelectTrigger>
                            <SelectContent>
                                {variants.map((v) => (
                                    <SelectItem key={v.id} value={String(v.id)}>
                                        {v.product_name} — {v.name} ({v.sku})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger>
                                <SelectValue placeholder="All Warehouses" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((wh) => (
                                    <SelectItem key={wh.id} value={String(wh.id)}>
                                        {wh.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={batchId} onValueChange={setBatchId}>
                            <SelectTrigger>
                                <SelectValue placeholder="All Batches" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Batches</SelectItem>
                                {batches
                                    .filter((b) => !variantId || String(b.variant_id) === variantId)
                                    .map((b) => (
                                        <SelectItem key={b.id} value={String(b.id)}>
                                            {b.batch_code}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>

                        <Select value={movementType} onValueChange={setMovementType}>
                            <SelectTrigger>
                                <SelectValue placeholder="All Types" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Movement Types</SelectItem>
                                {movementTypes.map((t) => (
                                    <SelectItem key={t.value} value={t.value}>
                                        {t.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />

                        <Select value={dateBasis} onValueChange={setDateBasis}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="occurred_at">Occurrence Time</SelectItem>
                                <SelectItem value="created_at">Posting Time (Audit)</SelectItem>
                            </SelectContent>
                        </Select>

                        <div className="flex gap-2">
                            <Button onClick={applyFilters} className="flex-1">
                                Apply
                            </Button>
                            <Button variant="outline" size="icon" onClick={resetFilters} title="Reset filters">
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <BookOpen className="h-4 w-4" />
                            Statement ({ledger.date_from} to {ledger.date_to})
                        </CardTitle>
                        <CardDescription>
                            {selectedVariant
                                ? `${selectedVariant.product_name} — ${selectedVariant.name} (${selectedVariant.sku})`
                                : 'Select a variant to view its ledger'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-3 py-2.5 font-medium">ID</th>
                                    <th className="px-3 py-2.5 font-medium">Date</th>
                                    <th className="px-3 py-2.5 font-medium">Type</th>
                                    <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Stock In</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Stock Out</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Running Balance</th>
                                    <th className="px-3 py-2.5 font-medium">Source</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                <tr className="bg-muted/30 font-medium">
                                    <td className="px-3 py-2.5" colSpan={6}>
                                        Opening Balance
                                    </td>
                                    <td className="px-3 py-2.5 text-right">
                                        {ledger.opening_balance} {unit}
                                    </td>
                                    <td className="px-3 py-2.5">—</td>
                                </tr>

                                {ledger.rows.map((r) => (
                                    <tr key={r.id} className="hover:bg-muted/40">
                                        <td className="px-3 py-2.5 font-mono text-xs">#{r.id}</td>
                                        <td className="px-3 py-2.5 text-xs">
                                            {r.occurred_at ? new Date(r.occurred_at).toLocaleString() : '—'}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <Badge variant="outline">{r.movement_type_label}</Badge>
                                        </td>
                                        <td className="px-3 py-2.5">{r.warehouse_name}</td>
                                        <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                                            {Number(r.stock_in) > 0 ? `+${r.stock_in}` : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-right text-rose-600 dark:text-rose-400">
                                            {Number(r.stock_out) > 0 ? `-${r.stock_out}` : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-semibold">
                                            {r.running_balance} {unit}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs">
                                            {r.source_url ? (
                                                <Link href={r.source_url} className="text-primary hover:underline">
                                                    {r.source_type} #{r.source_id}
                                                </Link>
                                            ) : (
                                                r.source_type ?? '—'
                                            )}
                                        </td>
                                    </tr>
                                ))}

                                <tr className="bg-muted/30 font-semibold">
                                    <td className="px-3 py-2.5" colSpan={4}>
                                        Closing Balance
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                                        +{ledger.total_in}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-rose-600 dark:text-rose-400">
                                        -{ledger.total_out}
                                    </td>
                                    <td className="px-3 py-2.5 text-right">
                                        {ledger.closing_balance} {unit}
                                    </td>
                                    <td className="px-3 py-2.5">—</td>
                                </tr>
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
