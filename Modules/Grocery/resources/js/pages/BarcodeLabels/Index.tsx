import React, { useState } from 'react';
import axios from 'axios';
import { Head, Link, router } from '@inertiajs/react';
import { ColumnDef } from '@tanstack/react-table';
import {
    AlertCircle,
    BarChart3,
    Barcode,
    CheckCircle2,
    Layers,
    Palette,
    Plus,
    Printer,
    RefreshCw,
    Tag,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BarcodeIndexProps {
    variants: {
        data: any[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    kpis: {
        with_barcodes: number;
        missing_barcodes: number;
        active_templates: number;
        labels_generated: number;
        print_jobs: number;
        confirmed_jobs: number;
    };
    templates: any[];
    printers: any[];
    jobs: any[];
    filters: { search: string; per_page: number };
}

export default function BarcodeLabelsIndex({
    variants,
    kpis,
    templates,
    printers,
    jobs,
    filters,
}: BarcodeIndexProps) {
    const [tab, setTab] = useState<'products' | 'templates' | 'printers' | 'history'>('products');
    const [search, setSearch] = useState(filters.search || '');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [printerName, setPrinterName] = useState('');
    const [printerType, setPrinterType] = useState<'thermal' | 'a4_sheet' | 'browser'>('thermal');

    const applySearch = (page = 1, perPage = filters.per_page) => {
        router.get(
            '/grocery/barcode-labels',
            { search, page, per_page: perPage },
            { preserveState: true, replace: true }
        );
    };

    const handleGenerateBarcode = async (variantId: number) => {
        setBusyId(variantId);
        try {
            await axios.post('/grocery/barcode-labels/generate-barcode', { variant_id: variantId });
            router.reload({ only: ['variants', 'kpis'] });
        } finally {
            setBusyId(null);
        }
    };

    const handleCreatePrinter = async (e: React.FormEvent) => {
        e.preventDefault();
        await axios.post('/grocery/barcode-labels/printers', {
            name: printerName,
            printer_type: printerType,
            width_mm: printerType === 'a4_sheet' ? 210 : 50,
            height_mm: printerType === 'a4_sheet' ? 297 : 30,
            dpi: 203,
        });
        setPrinterName('');
        router.reload({ only: ['printers'] });
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: 'product',
            header: 'Product / Variant',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.product?.name}</div>
                    <div className="text-xs text-muted-foreground">{row.original.name}</div>
                </div>
            ),
        },
        {
            accessorKey: 'sku',
            header: 'SKU',
            cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
        },
        {
            accessorKey: 'barcode',
            header: 'Barcode',
            cell: ({ row }) =>
                row.original.barcode ? (
                    <span className="font-mono text-xs font-semibold">{row.original.barcode}</span>
                ) : (
                    <Badge variant="destructive" className="text-xs">
                        Missing Barcode
                    </Badge>
                ),
        },
        {
            accessorKey: 'base_unit',
            header: 'Unit',
            cell: ({ row }) => row.original.base_unit?.short_name || row.original.base_unit?.name || '—',
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1.5">
                    {!row.original.barcode && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === row.original.id}
                            onClick={() => handleGenerateBarcode(row.original.id)}
                        >
                            <Barcode className="mr-1 h-3.5 w-3.5" />
                            Generate
                        </Button>
                    )}
                    <Button size="sm" variant="ghost" asChild>
                        <Link href={`/grocery/barcode-labels/create?variant_id=${row.original.id}`}>Print</Link>
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Barcode Labels', href: '/grocery/barcode-labels' },
            ]}
        >
            <Head title="Barcode Labels & Printing" />

            <div className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Barcode Labels & Printing</h1>
                        <p className="text-sm text-muted-foreground">
                            Design, generate and print product, price, batch and repacking labels.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcode-labels/designer">
                                <Palette className="mr-1.5 h-4 w-4" />
                                Label Designer
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcode-labels/reports">
                                <BarChart3 className="mr-1.5 h-4 w-4" />
                                Reports
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/grocery/barcode-labels/create">
                                <Plus className="mr-1.5 h-4 w-4" />
                                New Print Job
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid>
                    <MetricCard
                        title="Products with Barcodes"
                        description="Variants with usable barcode mappings"
                        value={kpis.with_barcodes}
                        color="indigo"
                        icon={Barcode}
                    />
                    <MetricCard
                        title="Missing Barcodes"
                        description="Eligible variants requiring configuration"
                        value={kpis.missing_barcodes}
                        color="rose"
                        icon={AlertCircle}
                    />
                    <MetricCard
                        title="Active Label Templates"
                        description="Reusable available label layouts"
                        value={kpis.active_templates}
                        color="violet"
                        icon={Layers}
                    />
                    <MetricCard
                        title="Labels Generated"
                        description="Labels generated within the selected period"
                        value={kpis.labels_generated}
                        color="blue"
                        icon={Tag}
                    />
                    <MetricCard
                        title="Print Jobs"
                        description="Recorded printing requests"
                        value={kpis.print_jobs}
                        color="amber"
                        icon={Printer}
                    />
                    <MetricCard
                        title="Confirmed Print Jobs"
                        description="Jobs with supported completion confirmation"
                        value={kpis.confirmed_jobs}
                        color="emerald"
                        icon={CheckCircle2}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={tab === 'products' ? 'default' : 'outline'} onClick={() => setTab('products')}>
                        Print Labels
                    </Button>
                    <Button size="sm" variant={tab === 'templates' ? 'default' : 'outline'} onClick={() => setTab('templates')}>
                        Label Templates ({templates.length})
                    </Button>
                    <Button size="sm" variant={tab === 'printers' ? 'default' : 'outline'} onClick={() => setTab('printers')}>
                        Printer Settings ({printers.length})
                    </Button>
                    <Button size="sm" variant={tab === 'history' ? 'default' : 'outline'} onClick={() => setTab('history')}>
                        Print History ({jobs.length})
                    </Button>
                </div>

                {tab === 'products' && (
                    <>
                        <div className="flex items-center gap-2">
                            <Input
                                className="max-w-sm"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applySearch(1)}
                                placeholder="Search product, SKU, barcode..."
                            />
                            <Button size="sm" onClick={() => applySearch(1)}>
                                Search
                            </Button>
                        </div>

                        <DataTable
                            columns={columns}
                            data={variants.data}
                            manualPagination
                            pageCount={variants.last_page}
                            pageIndex={variants.current_page - 1}
                            pageSize={variants.per_page}
                            totalRecords={variants.total}
                            onPaginationChange={(pageIndex, pageSize) => applySearch(pageIndex + 1, pageSize)}
                        />
                    </>
                )}

                {tab === 'templates' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {templates.map((t) => (
                            <Card key={t.id}>
                                <CardHeader>
                                    <CardTitle className="text-base">{t.name}</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <div className="flex justify-between text-xs text-muted-foreground">
                                        <span>Code: {t.code}</span>
                                        <span>{t.width_mm} × {t.height_mm} mm</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2">
                                        <Badge variant={t.is_active ? 'default' : 'secondary'}>
                                            {t.is_active ? 'Active' : 'Inactive'}
                                        </Badge>
                                        <Button size="sm" variant="outline" asChild>
                                            <Link href={`/grocery/barcode-labels/designer?template_id=${t.id}`}>
                                                Edit in Designer
                                            </Link>
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {tab === 'printers' && (
                    <div className="space-y-4">
                        <form onSubmit={handleCreatePrinter} className="grid grid-cols-1 gap-3 rounded-lg border p-4 sm:grid-cols-4">
                            <div>
                                <Label className="text-xs">Printer Profile Name *</Label>
                                <Input value={printerName} onChange={(e) => setPrinterName(e.target.value)} placeholder="Xprinter XP-365B" required />
                            </div>
                            <div>
                                <Label className="text-xs">Printer Type *</Label>
                                <select
                                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                                    value={printerType}
                                    onChange={(e) => setPrinterType(e.target.value as any)}
                                >
                                    <option value="thermal">Thermal Roll (50×30 mm)</option>
                                    <option value="a4_sheet">A4 Sticker Sheet</option>
                                    <option value="browser">Standard Browser Print</option>
                                </select>
                            </div>
                            <div className="flex items-end">
                                <Button type="submit" size="sm">
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add Printer Profile
                                </Button>
                            </div>
                        </form>
                        <div className="rounded-lg border overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Name</th>
                                        <th className="px-3 py-2 text-left">Type</th>
                                        <th className="px-3 py-2 text-left">Size</th>
                                        <th className="px-3 py-2 text-right">DPI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {printers.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                                                No printer profiles configured. Standard browser printing is available.
                                            </td>
                                        </tr>
                                    ) : (
                                        printers.map((p) => (
                                            <tr key={p.id}>
                                                <td className="px-3 py-2 font-medium">{p.name}</td>
                                                <td className="px-3 py-2 capitalize">{p.printer_type.replace('_', ' ')}</td>
                                                <td className="px-3 py-2">{p.width_mm} × {p.height_mm} mm</td>
                                                <td className="px-3 py-2 text-right">{p.dpi} DPI</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {tab === 'history' && (
                    <div className="rounded-lg border overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Job Ref</th>
                                    <th className="px-3 py-2 text-left">Template</th>
                                    <th className="px-3 py-2 text-right">Products</th>
                                    <th className="px-3 py-2 text-right">Labels</th>
                                    <th className="px-3 py-2 text-right">Reprints</th>
                                    <th className="px-3 py-2 text-left">Status</th>
                                    <th className="px-3 py-2 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {jobs.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                                            No print jobs recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    jobs.map((j) => (
                                        <tr key={j.id}>
                                            <td className="px-3 py-2 font-mono text-xs font-semibold">{j.job_ref}</td>
                                            <td className="px-3 py-2 text-xs">{j.template?.name || 'Default'}</td>
                                            <td className="px-3 py-2 text-right">{j.total_products}</td>
                                            <td className="px-3 py-2 text-right">{j.total_labels}</td>
                                            <td className="px-3 py-2 text-right">{j.reprint_count}</td>
                                            <td className="px-3 py-2">
                                                <Badge variant="outline" className="text-xs capitalize">
                                                    {j.status.replace('_', ' ')}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={async () => {
                                                        await axios.post(`/grocery/barcode-labels/${j.id}/reprint`);
                                                        router.reload({ only: ['jobs'] });
                                                    }}
                                                >
                                                    <RefreshCw className="mr-1 h-3 w-3" />
                                                    Reprint
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
