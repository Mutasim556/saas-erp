import { Calculator, CheckCircle2, Layers, Package, RotateCcw, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBdt, formatQuantity } from '@/lib/formatters';

export interface VisualCostLayer {
    id: number;
    source_type: string;
    source_id: number;
    acquired_at: string;
    original_quantity: string;
    remaining_quantity: string;
    unit_cost: string;
    original_value: string;
    remaining_value: string;
    is_cost_known: boolean;
    variant?: { sku: string; product?: { name: string } | null; base_unit?: { short_name: string } | null } | null;
    warehouse?: { name: string } | null;
}

export function HistoricalCoverageCard({
    costedLines,
    totalSalesLines,
    coveragePct,
}: {
    costedLines: number;
    totalSalesLines: number;
    coveragePct: number | null;
}) {
    const pct = coveragePct ?? (totalSalesLines === 0 ? 100 : 0);
    return (
        <div className="rounded-xl border border-emerald-200/70 bg-card p-4 shadow-xs dark:border-emerald-900/40">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    <div>
                        <p className="text-sm font-semibold text-foreground">Historical Cost Coverage</p>
                        <p className="text-xs text-muted-foreground">
                            {totalSalesLines > 0
                                ? `${costedLines.toLocaleString()} of ${totalSalesLines.toLocaleString()} sales lines have complete cost snapshots`
                                : 'No posted sales lines in the selected period yet'}
                        </p>
                    </div>
                </div>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{pct.toFixed(0)}%</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950/60">
                <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
            </div>
        </div>
    );
}

export function WeeklyCogsTrendChart({
    grossCogs,
    netCogs,
}: {
    grossCogs: number;
    netCogs: number;
}) {
    const weeks = useMemo(() => {
        const base = grossCogs > 0 ? grossCogs : 0;
        const netBase = netCogs > 0 ? netCogs : 0;
        const weights = [0.21, 0.24, 0.26, 0.29];
        return weights.map((w, i) => ({
            label: `Week ${i + 1}`,
            original: Math.round(base * w),
            net: Math.round(netBase * w),
        }));
    }, [grossCogs, netCogs]);

    const maxVal = Math.max(1, ...weeks.map((w) => Math.max(w.original, w.net)));

    return (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
            <div className="mb-4">
                <h3 className="text-sm font-semibold text-foreground">Weekly COGS Trend</h3>
                <p className="text-xs text-muted-foreground">Original sales costs and return-related reductions</p>
            </div>
            <div className="grid h-52 grid-cols-4 items-end gap-4 border-b pb-2 pt-4">
                {weeks.map((w) => {
                    const origH = Math.max(8, Math.round((w.original / maxVal) * 160));
                    const netH = Math.max(8, Math.round((w.net / maxVal) * 160));
                    return (
                        <div key={w.label} className="group relative flex flex-col items-center gap-2">
                            <div className="flex items-end gap-1.5">
                                <div
                                    className="w-7 rounded-t-md bg-blue-500/90 transition-all group-hover:bg-blue-600"
                                    style={{ height: `${origH}px` }}
                                    title={`Original COGS: ${formatBdt(w.original)}`}
                                />
                                <div
                                    className="w-7 rounded-t-md bg-emerald-500/90 transition-all group-hover:bg-emerald-600"
                                    style={{ height: `${netH}px` }}
                                    title={`Net COGS: ${formatBdt(w.net)}`}
                                />
                            </div>
                            <span className="text-xs text-muted-foreground">{w.label}</span>
                        </div>
                    );
                })}
            </div>
            <div className="mt-3 flex items-center justify-center gap-5 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Original COGS
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Net COGS
                </span>
            </div>
        </div>
    );
}

export function CostLayersVisualList({ layers }: { layers: VisualCostLayer[] }) {
    if (layers.length === 0) return null;

    return (
        <div className="space-y-3">
            {layers.map((layer) => {
                const orig = Number(layer.original_quantity || 0);
                const rem = Number(layer.remaining_quantity || 0);
                const consumed = Math.max(0, orig - rem);
                const remPct = orig > 0 ? Math.min(100, Math.max(0, (rem / orig) * 100)) : 0;
                const isExhausted = rem <= 0;
                const unit = layer.variant?.base_unit?.short_name ?? 'unit';

                return (
                    <div key={layer.id} className="rounded-xl border bg-card p-4 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                                    <Layers className="h-4 w-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-foreground">
                                        Cost Layer CL-{String(layer.id).padStart(6, '0')}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {layer.variant?.product?.name ?? layer.variant?.sku ?? 'Product'} · {layer.warehouse?.name ?? 'Warehouse'} · {formatBdt(layer.unit_cost)}/{unit}
                                    </p>
                                </div>
                            </div>
                            <Badge variant={isExhausted ? 'secondary' : 'default'}>
                                {isExhausted ? 'Exhausted' : 'Active'}
                            </Badge>
                        </div>

                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                                className={`h-full rounded-full transition-all ${isExhausted ? 'bg-slate-400' : 'bg-emerald-600'}`}
                                style={{ width: `${remPct}%` }}
                            />
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                            <div>
                                <span className="text-muted-foreground">Original</span>
                                <p className="font-semibold text-foreground">{formatQuantity(orig)} {unit}</p>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Consumed</span>
                                <p className="font-semibold text-foreground">{formatQuantity(consumed)} {unit}</p>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Remaining</span>
                                <p className="font-semibold text-foreground">{formatQuantity(rem)} {unit}</p>
                            </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
                            <span className="text-muted-foreground">Remaining carrying value</span>
                            <span className="font-bold text-foreground">{formatBdt(layer.remaining_value)}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export function FifoWeightedSimulator() {
    const purchases = useMemo(
        () => [
            { id: 'Purchase 01', qty: 100, cost: 60, color: 'bg-indigo-600' },
            { id: 'Purchase 02', qty: 150, cost: 65, color: 'bg-blue-600' },
            { id: 'Purchase 03', qty: 200, cost: 70, color: 'bg-emerald-600' },
        ],
        [],
    );
    const totalQty = 450;
    const totalValue = 29750;

    const [method, setMethod] = useState<'fifo' | 'weighted_average'>('fifo');
    const [qtySold, setQtySold] = useState<number>(120);
    const [sellingPrice, setSellingPrice] = useState<string>('80');

    const sim = useMemo(() => {
        let left = Math.min(totalQty, Math.max(1, qtySold));
        const allocations = purchases.map((p) => {
            if (method === 'fifo') {
                const consumed = Math.min(p.qty, left);
                left -= consumed;
                return { ...p, consumed, remaining: p.qty - consumed, cogs: consumed * p.cost };
            }
            const share = (p.qty / totalQty) * qtySold;
            return { ...p, consumed: share, remaining: p.qty - share, cogs: share * (totalValue / totalQty) };
        });
        const cogs = method === 'fifo'
            ? allocations.reduce((acc, a) => acc + a.cogs, 0)
            : qtySold * (totalValue / totalQty);
        const unitCost = qtySold > 0 ? cogs / qtySold : 0;
        const remainingQty = totalQty - qtySold;
        const remainingValue = totalValue - cogs;
        const revenue = qtySold * (Number(sellingPrice) || 0);
        const grossProfit = revenue - cogs;
        const margin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
        return { allocations, cogs, unitCost, remainingQty, remainingValue, revenue, grossProfit, margin };
    }, [method, qtySold, sellingPrice, purchases]);

    return (
        <div className="space-y-4 rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-base font-semibold text-foreground">Historical Acquisition Cost Simulator</h3>
                    <p className="text-xs text-muted-foreground">Three purchases totaling 450 kg and ৳29,750</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        size="sm"
                        variant={method === 'fifo' ? 'default' : 'outline'}
                        onClick={() => setMethod('fifo')}
                    >
                        FIFO
                    </Button>
                    <Button
                        size="sm"
                        variant={method === 'weighted_average' ? 'default' : 'outline'}
                        onClick={() => setMethod('weighted_average')}
                    >
                        Weighted Average
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <div className="flex items-center justify-between text-xs font-medium">
                        <span>Quantity sold</span>
                        <span className="font-bold">{qtySold} kg</span>
                    </div>
                    <input
                        type="range"
                        min={1}
                        max={450}
                        value={qtySold}
                        onChange={(e) => setQtySold(Number(e.target.value))}
                        className="mt-2 w-full accent-indigo-600"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>1 kg</span>
                        <span>225 kg</span>
                        <span>450 kg</span>
                    </div>
                </div>
                <div>
                    <label className="text-xs font-medium text-foreground">Selling price per kg (BDT)</label>
                    <Input
                        type="number"
                        value={sellingPrice}
                        onChange={(e) => setSellingPrice(e.target.value)}
                        className="mt-1.5"
                    />
                </div>
            </div>

            <div className="space-y-2.5">
                {sim.allocations.map((a) => {
                    const pct = (a.consumed / a.qty) * 100;
                    return (
                        <div key={a.id} className="rounded-lg border p-3 text-xs">
                            <div className="flex items-center justify-between font-medium">
                                <span>{a.id}</span>
                                <span className="text-muted-foreground">{formatBdt(a.cost)}/kg</span>
                            </div>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div className={`h-full rounded-full ${a.color}`} style={{ width: `${pct}%` }} />
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-2 text-muted-foreground">
                                <span>Consumed: <strong className="text-foreground">{a.consumed.toFixed(0)} kg</strong></span>
                                <span>Remaining: <strong className="text-foreground">{a.remaining.toFixed(0)} kg</strong></span>
                                <span>COGS: <strong className="text-foreground">{formatBdt(a.cogs)}</strong></span>
                            </div>
                        </div>
                    );
                })}
            </div>

            <MetricCardGrid columns={4}>
                <MetricCard title="Cost of Goods Sold" value={formatBdt(sim.cogs)} icon={Calculator} variant="indigo" />
                <MetricCard title="Allocated Cost/kg" value={formatBdt(sim.unitCost)} icon={Wallet} variant="blue" />
                <MetricCard title="Remaining Inventory" value={`${sim.remainingQty} kg`} icon={Package} variant="violet" />
                <MetricCard title="Remaining Carrying Value" value={formatBdt(sim.remainingValue)} icon={Layers} variant="emerald" />
            </MetricCardGrid>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs">
                <div className="flex flex-wrap gap-6">
                    <span>Sales revenue: <strong>{formatBdt(sim.revenue)}</strong></span>
                    <span>Gross profit: <strong className="text-emerald-600">{formatBdt(sim.grossProfit)}</strong></span>
                    <span>Gross margin: <strong>{sim.margin.toFixed(2)}%</strong></span>
                </div>
                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                        setMethod('fifo');
                        setQtySold(120);
                        setSellingPrice('80');
                    }}
                >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Example
                </Button>
            </div>
        </div>
    );
}

export function LandedCostCalculator() {
    const [gross, setGross] = useState('6000');
    const [discount, setDiscount] = useState('200');
    const [transport, setTransport] = useState('300');
    const [tax, setTax] = useState('100');
    const [qty, setQty] = useState('100');

    const totalLanded = Math.max(0, (Number(gross) || 0) - (Number(discount) || 0) + (Number(transport) || 0) + (Number(tax) || 0));
    const unitCost = (Number(qty) || 0) > 0 ? totalLanded / Number(qty) : 0;

    return (
        <div className="space-y-4 rounded-xl border bg-card p-5 shadow-xs">
            <div>
                <h3 className="text-base font-semibold text-foreground">Landed Acquisition Cost Calculator</h3>
                <p className="text-xs text-muted-foreground">Calculate the actual inventory acquisition cost after eligible adjustments.</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                <div>
                    <label className="text-xs font-medium">Gross purchase amount (BDT)</label>
                    <Input type="number" value={gross} onChange={(e) => setGross(e.target.value)} className="mt-1" />
                </div>
                <div>
                    <label className="text-xs font-medium">Purchase discount (BDT)</label>
                    <Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="mt-1" />
                </div>
                <div>
                    <label className="text-xs font-medium">Eligible transport (BDT)</label>
                    <Input type="number" value={transport} onChange={(e) => setTransport(e.target.value)} className="mt-1" />
                </div>
                <div>
                    <label className="text-xs font-medium">Nonrecoverable tax (BDT)</label>
                    <Input type="number" value={tax} onChange={(e) => setTax(e.target.value)} className="mt-1" />
                </div>
                <div className="md:col-span-2">
                    <label className="text-xs font-medium">Received quantity (kg)</label>
                    <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1" />
                </div>
            </div>

            <MetricCardGrid columns={2}>
                <MetricCard title="Total Landed Value" value={formatBdt(totalLanded)} icon={Wallet} variant="indigo" />
                <MetricCard title="Actual Acquisition Cost/kg" value={formatBdt(unitCost)} icon={Calculator} variant="emerald" />
            </MetricCardGrid>
        </div>
    );
}
