import { Head, Link, router } from '@inertiajs/react';
import { Barcode, Check, Copy, Eye, LayoutGrid, List, Plus, ScanLine, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { BarcodePreviewDialog, type PreviewBarcodeItem } from '../../components/Barcodes/BarcodePreviewDialog';

interface BarcodeItem {
    id: number;
    barcode: string;
    symbology: string;
    source: string;
    is_primary: boolean;
    status: string;
    variant?: {
        id: number;
        name: string;
        sku: string | null;
        product?: { name: string };
    };
    variant_unit?: {
        unit?: { short_name: string };
    };
}

interface Props {
    barcodes: {
        data: BarcodeItem[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        from: number | null;
        to: number | null;
        total: number;
        last_page: number;
    };
    stats: {
        total: number;
        manufacturer: number;
        internal: number;
        active: number;
    };
    filters: { search: string; source: string; status: string };
    can: { create: boolean; update: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Barcode Management', href: '/grocery/barcodes' },
];

export default function BarcodesIndex({ barcodes, stats, filters, can }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [previewItem, setPreviewItem] = useState<PreviewBarcodeItem | null>(null);

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/barcodes',
            {
                search: next.search ?? search,
                source: next.source ?? filters.source,
                status: next.status ?? filters.status,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCopy = (id: number, code: string) => {
        navigator.clipboard?.writeText(code);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 1500);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Barcode Management" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <Barcode className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">Barcode Management</h1>
                            <p className="text-sm text-muted-foreground">
                                Manufacturer and internal barcodes linked to inventory-bearing variants and units.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcodes/lookup">
                                <ScanLine className="mr-1.5 h-4 w-4" />
                                Scanner Lookup
                            </Link>
                        </Button>
                        {can.create && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => router.post('/grocery/barcodes/generate-missing', {}, { preserveScroll: true })}
                                >
                                    <Sparkles className="mr-1.5 h-4 w-4" />
                                    Generate Missing
                                </Button>
                                <Button size="sm" asChild>
                                    <Link href="/grocery/barcodes/create">
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Add Barcode
                                    </Link>
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Barcodes" value={stats.total} icon={Barcode} />
                    <StatCard title="Manufacturer" value={stats.manufacturer} icon={Barcode} />
                    <StatCard title="Internal" value={stats.internal} icon={Sparkles} />
                    <StatCard title="Active" value={stats.active} icon={Barcode} />
                </div>

                <Card>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search });
                            }}
                            className="relative flex-1 sm:max-w-sm"
                        >
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search barcode, SKU, or variant..."
                                className="pl-9"
                            />
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
                            {(['all', 'manufacturer', 'internal'] as const).map((src) => (
                                <Button
                                    key={src}
                                    type="button"
                                    size="sm"
                                    variant={filters.source === src ? 'default' : 'outline'}
                                    onClick={() => applyFilters({ source: src })}
                                    className="capitalize"
                                >
                                    {src}
                                </Button>
                            ))}

                            <div className="flex rounded-lg border p-0.5">
                                <Button
                                    type="button"
                                    variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setViewMode('grid')}
                                >
                                    <LayoutGrid className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setViewMode('table')}
                                >
                                    <List className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {barcodes.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Barcode className="mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-medium">No barcodes found</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Click "Generate Missing" to create internal Code 128 barcodes or add a manufacturer barcode.
                            </p>
                        </CardContent>
                    </Card>
                ) : viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {barcodes.data.map((b) => (
                            <Card key={b.id}>
                                <CardContent className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="font-semibold">{b.variant?.name}</div>
                                            <div className="text-xs text-muted-foreground">
                                                Unit: {b.variant_unit?.unit?.short_name ?? '—'}
                                            </div>
                                        </div>
                                        <StatusSwitch
                                            status={b.status}
                                            url={`/grocery/barcodes/${b.id}/status`}
                                            disabled={!can.update}
                                            label={b.barcode}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-black border">
                                        <span className="font-mono text-sm font-bold tracking-wider">{b.barcode}</span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-black"
                                            onClick={() => handleCopy(b.id, b.barcode)}
                                        >
                                            {copiedId === b.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                        </Button>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                        <div className="flex flex-wrap gap-1.5">
                                            <Badge variant="outline" className="uppercase text-[11px]">{b.symbology}</Badge>
                                            <Badge variant="secondary" className="capitalize text-[11px]">{b.source}</Badge>
                                            {b.is_primary && <Badge className="bg-emerald-500/15 text-emerald-700 text-[11px]">Primary</Badge>}
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => setPreviewItem(b)}
                                        >
                                            <Eye className="mr-1 h-3.5 w-3.5" />
                                            Preview
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Barcode</th>
                                    <th className="px-4 py-3 font-medium">Variant</th>
                                    <th className="px-4 py-3 font-medium">Unit</th>
                                    <th className="px-4 py-3 font-medium">Symbology</th>
                                    <th className="px-4 py-3 font-medium">Source</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {barcodes.data.map((b) => (
                                    <tr key={b.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3 font-mono font-medium">{b.barcode}</td>
                                        <td className="px-4 py-3">{b.variant?.name}</td>
                                        <td className="px-4 py-3">{b.variant_unit?.unit?.short_name ?? '—'}</td>
                                        <td className="px-4 py-3 uppercase text-xs">{b.symbology}</td>
                                        <td className="px-4 py-3 capitalize">{b.source}</td>
                                        <td className="px-4 py-3">
                                            <StatusSwitch
                                                status={b.status}
                                                url={`/grocery/barcodes/${b.id}/status`}
                                                disabled={!can.update}
                                                label={b.barcode}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {barcodes.last_page > 1 && (
                    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                        <p className="text-xs text-muted-foreground">
                            Showing {barcodes.from ?? 0} to {barcodes.to ?? 0} of {barcodes.total} barcodes
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                            {barcodes.links.map((link, idx) => (
                                <Button
                                    key={idx}
                                    type="button"
                                    size="sm"
                                    variant={link.active ? 'default' : 'outline'}
                                    disabled={!link.url}
                                    onClick={() => link.url && router.visit(link.url, { preserveState: true, preserveScroll: true })}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <BarcodePreviewDialog
                item={previewItem}
                open={previewItem !== null}
                onOpenChange={(open) => !open && setPreviewItem(null)}
            />
        </AppLayout>
    );
}
