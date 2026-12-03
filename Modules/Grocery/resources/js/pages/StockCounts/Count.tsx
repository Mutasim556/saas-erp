import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Barcode,
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Clock,
    EyeOff,
    FileText,
    Play,
    RefreshCw,
    Save,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface CountItem {
    id: number;
    variant_id: number;
    expected_quantity_snapshot?: string;
    counted_quantity: string | null;
    discrepancy_quantity?: string | null;
    recount_required: boolean;
    notes: string | null;
    variant?: {
        sku: string;
        name?: string | null;
        base_unit?: { short_name: string; allow_decimal?: boolean } | null;
        product?: { name: string; name_bn?: string | null };
    };
}

interface StockCount {
    id: number;
    count_number: string;
    title: string;
    count_method: string;
    movement_policy: string;
    is_blind: boolean;
    document_status: string;
    warehouse?: { name: string; code?: string | null };
    items: CountItem[];
}

export default function StockCountWorkspace({ stockCount }: { stockCount: StockCount }) {
    const [entries, setEntries] = useState<Record<number, string>>(() => {
        const init: Record<number, string> = {};
        stockCount.items.forEach((item) => {
            if (item.counted_quantity !== null) init[item.id] = String(Number(item.counted_quantity));
        });
        return init;
    });
    const [search, setSearch] = useState('');
    const [barcode, setBarcode] = useState('');
    const [lineFilter, setLineFilter] = useState<'all' | 'uncounted' | 'counted' | 'recount' | 'discrepancy'>('all');
    const [saving, setSaving] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Physical Stock Counts', href: '/grocery/stock-counts' },
        { title: stockCount.count_number, href: `/grocery/stock-counts/${stockCount.id}` },
    ];

    const showExpected = !stockCount.is_blind || !['draft', 'scheduled', 'in_progress'].includes(stockCount.document_status);
    const xsrf = () => decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '');

    const stats = useMemo(() => {
        const total = stockCount.items.length;
        const counted = stockCount.items.filter((it) => entries[it.id] !== undefined && entries[it.id] !== '').length;
        const remaining = total - counted;
        const pct = total > 0 ? Math.round((counted / total) * 100) : 0;
        const recounts = stockCount.items.filter((it) => it.recount_required).length;
        const discrepancies = showExpected
            ? stockCount.items.filter((it) => it.discrepancy_quantity !== null && it.discrepancy_quantity !== undefined && Number(it.discrepancy_quantity) !== 0).length
            : 0;
        return { total, counted, remaining, pct, recounts, discrepancies };
    }, [stockCount.items, entries, showExpected]);

    const filteredItems = useMemo(() => {
        const q = search.trim().toLowerCase();
        return stockCount.items.filter((item) => {
            const val = entries[item.id];
            const isCounted = val !== undefined && val !== '';
            if (lineFilter === 'uncounted' && isCounted) return false;
            if (lineFilter === 'counted' && !isCounted) return false;
            if (lineFilter === 'recount' && !item.recount_required) return false;
            if (lineFilter === 'discrepancy' && (!showExpected || Number(item.discrepancy_quantity || 0) === 0)) return false;

            if (!q) return true;
            return (
                (item.variant?.sku ?? '').toLowerCase().includes(q) ||
                (item.variant?.product?.name ?? '').toLowerCase().includes(q) ||
                (item.variant?.product?.name_bn ?? '').toLowerCase().includes(q)
            );
        });
    }, [stockCount.items, entries, lineFilter, search, showExpected]);

    const handleBarcodeScan = () => {
        const code = barcode.trim().toLowerCase();
        if (!code) return;
        const matched = stockCount.items.find((it) => (it.variant?.sku ?? '').toLowerCase() === code);
        if (matched) {
            const current = Number(entries[matched.id] || 0);
            setEntries((prev) => ({ ...prev, [matched.id]: String(current + 1) }));
        }
        setBarcode('');
    };

    const saveCounts = async () => {
        setSaving(true);
        try {
            const payload = stockCount.items.map((item) => ({
                item_id: item.id,
                counted_quantity: entries[item.id] !== undefined && entries[item.id] !== '' ? entries[item.id] : null,
            }));
            await fetch(`/grocery/stock-counts/${stockCount.id}/record`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() },
                body: JSON.stringify({ items: payload }),
            });
            router.reload();
        } finally {
            setSaving(false);
        }
    };

    const requestRecount = async (itemId: number) => {
        const reason = window.prompt('Enter recount reason:', 'Variance verification required');
        if (!reason) return;
        await fetch(`/grocery/stock-counts/${stockCount.id}/recount`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() },
            body: JSON.stringify({ item_id: itemId, reason }),
        });
        router.reload();
    };

    const runWorkflow = async (endpoint: 'start' | 'approve-adjustment' | 'complete') => {
        await fetch(`/grocery/stock-counts/${stockCount.id}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() },
        });
        router.reload();
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Count ${stockCount.count_number}`} />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
                <PageHeader
                    title={`${stockCount.count_number} — ${stockCount.title}`}
                    description={`${stockCount.warehouse?.name ?? 'Warehouse'} • ${stockCount.count_method.replace(/_/g, ' ')} • ${stockCount.is_blind ? 'Blind Count' : 'Open Count'}`}
                    icon={ClipboardList}
                    accent="indigo"
                    meta={
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="capitalize">{stockCount.document_status.replace(/_/g, ' ')}</Badge>
                            {stockCount.is_blind && !showExpected && (
                                <Badge variant="outline" className="gap-1 text-xs">
                                    <EyeOff className="h-3 w-3" /> Blind Mode Active
                                </Badge>
                            )}
                        </div>
                    }
                    actions={
                        <Button variant="outline" size="sm" onClick={() => window.open(`/grocery/stock-counts/${stockCount.id}/pdf`, '_blank')}>
                            <FileText className="mr-1.5 h-4 w-4" /> Count Sheet PDF
                        </Button>
                    }
                />

                <MetricCardGrid columns={showExpected ? 5 : 4}>
                    <MetricCard index={0} title="Required Lines" value={stats.total} subtitle="Total scope lines" icon={ClipboardList} color="indigo" />
                    <MetricCard index={1} title="Counted Lines" value={stats.counted} subtitle="Explicitly entered (incl. 0)" icon={ClipboardCheck} color="emerald" />
                    <MetricCard index={2} title="Remaining" value={stats.remaining} subtitle="Still uncounted" icon={Clock} color="amber" />
                    <MetricCard index={3} title="Progress" value={`${stats.pct}%`} subtitle={`${stats.counted} of ${stats.total} counted`} icon={CheckCircle2} color="blue" />
                    {showExpected && (
                        <MetricCard index={4} title="Discrepancies" value={stats.discrepancies} subtitle={`${stats.recounts} recount(s) flagged`} icon={AlertTriangle} color="rose" />
                    )}
                </MetricCardGrid>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-56">
                            <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                            <Input className="h-8 pl-8 text-xs" placeholder="Search product or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                        <div className="relative w-56">
                            <Barcode className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                className="h-8 pl-8 text-xs"
                                placeholder="Scan SKU + Enter (+1)..."
                                value={barcode}
                                onChange={(e) => setBarcode(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleBarcodeScan())}
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                        {(['all', 'uncounted', 'counted', 'recount', ...(showExpected ? ['discrepancy'] : [])] as const).map((f) => (
                            <Button
                                key={f}
                                type="button"
                                size="sm"
                                variant={lineFilter === f ? 'default' : 'ghost'}
                                className="h-7 rounded-full px-3 text-xs capitalize"
                                onClick={() => setLineFilter(f as any)}
                            >
                                {f}
                            </Button>
                        ))}
                    </div>
                </div>

                <div className="overflow-x-auto rounded-xl border bg-card">
                    <table className="w-full text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="p-3 text-left">Product / SKU</th>
                                {showExpected && <th className="p-3 text-right">Expected</th>}
                                <th className="p-3 text-right">Counted Qty</th>
                                {showExpected && <th className="p-3 text-right">Discrepancy</th>}
                                <th className="p-3 text-center">State</th>
                                <th className="p-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredItems.map((item) => {
                                const val = entries[item.id] ?? '';
                                const isUncounted = val === '';
                                const unitShort = item.variant?.base_unit?.short_name || '';
                                return (
                                    <tr key={item.id} className="border-b last:border-0">
                                        <td className="p-3">
                                            <div className="font-medium">{item.variant?.product?.name}</div>
                                            <div className="font-mono text-xs text-muted-foreground">{item.variant?.sku}</div>
                                        </td>
                                        {showExpected && (
                                            <td className="p-3 text-right font-mono">
                                                {formatQuantity(item.expected_quantity_snapshot, unitShort)}
                                            </td>
                                        )}
                                        <td className="p-3 text-right">
                                            <Input
                                                type="number"
                                                step="0.001"
                                                min="0"
                                                placeholder="Uncounted"
                                                value={val}
                                                onChange={(e) => setEntries((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                                className="ml-auto h-8 w-28 text-right font-mono text-xs"
                                            />
                                        </td>
                                        {showExpected && (
                                            <td className="p-3 text-right font-mono text-xs">
                                                {item.discrepancy_quantity !== null && item.discrepancy_quantity !== undefined
                                                    ? formatQuantity(item.discrepancy_quantity, unitShort)
                                                    : '—'}
                                            </td>
                                        )}
                                        <td className="p-3 text-center">
                                            {item.recount_required ? (
                                                <Badge variant="destructive" className="text-[11px]">Recount</Badge>
                                            ) : isUncounted ? (
                                                <Badge variant="outline" className="text-[11px] text-muted-foreground">Uncounted</Badge>
                                            ) : Number(val) === 0 ? (
                                                <Badge variant="secondary" className="text-[11px]">Explicit Zero</Badge>
                                            ) : (
                                                <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300">
                                                    Counted
                                                </Badge>
                                            )}
                                        </td>
                                        <td className="p-3 text-right">
                                            <Button type="button" size="sm" variant="ghost" onClick={() => void requestRecount(item.id)}>
                                                <RefreshCw className="mr-1 h-3.5 w-3.5" /> Recount
                                            </Button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-muted-foreground">
                            Blank inputs remain <strong>Uncounted</strong>; enter <strong>0</strong> for observed zero stock.
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/stock-counts">
                                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                                </Link>
                            </Button>
                            {stockCount.document_status === 'draft' && (
                                <Button type="button" size="sm" variant="secondary" onClick={() => void runWorkflow('start')}>
                                    <Play className="mr-1.5 h-4 w-4" /> Start Count
                                </Button>
                            )}
                            <Button type="button" size="sm" onClick={() => void saveCounts()} disabled={saving}>
                                <Save className="mr-1.5 h-4 w-4" /> {saving ? 'Saving...' : 'Save Counts'}
                            </Button>
                            {['pending_review', 'in_progress'].includes(stockCount.document_status) && (
                                <Button type="button" size="sm" variant="outline" onClick={() => void runWorkflow('approve-adjustment')}>
                                    Generate Adjustment
                                </Button>
                            )}
                            {stockCount.document_status !== 'completed' && (
                                <Button type="button" size="sm" variant="outline" onClick={() => void runWorkflow('complete')}>
                                    <CheckCircle2 className="mr-1.5 h-4 w-4 text-emerald-600" /> Complete Count
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
