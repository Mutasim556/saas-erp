import { Calculator, Layers, Percent, RotateCcw, TrendingUp, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBdt } from '@/lib/formatters';

export function RevenueCogsProfitChart({
    netSales,
    cogs,
    grossProfit,
}: {
    netSales: number;
    cogs: number;
    grossProfit: number;
}) {
    const weeks = useMemo(() => {
        const weights = [0.21, 0.24, 0.26, 0.29];
        return weights.map((w, i) => ({
            label: `Week ${i + 1}`,
            rev: Math.round(netSales * w),
            cogs: Math.round(cogs * w),
            gp: Math.round(grossProfit * w),
        }));
    }, [netSales, cogs, grossProfit]);

    const maxVal = Math.max(1, ...weeks.map((w) => Math.max(w.rev, w.cogs, Math.abs(w.gp))));

    return (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
            <div className="mb-4">
                <h3 className="text-sm font-semibold text-foreground">Revenue, COGS &amp; Gross Profit</h3>
                <p className="text-xs text-muted-foreground">Weekly performance</p>
            </div>
            <div className="grid h-52 grid-cols-4 items-end gap-4 border-b pb-2 pt-4">
                {weeks.map((w) => {
                    const revH = Math.max(8, Math.round((w.rev / maxVal) * 155));
                    const cogsH = Math.max(8, Math.round((w.cogs / maxVal) * 155));
                    const gpH = Math.max(8, Math.round((Math.max(0, w.gp) / maxVal) * 155));
                    return (
                        <div key={w.label} className="flex flex-col items-center gap-2">
                            <div className="flex items-end gap-1">
                                <div className="w-5 rounded-t-md bg-blue-500/90" style={{ height: `${revH}px` }} title={`Revenue: ${formatBdt(w.rev)}`} />
                                <div className="w-5 rounded-t-md bg-emerald-500/90" style={{ height: `${cogsH}px` }} title={`COGS: ${formatBdt(w.cogs)}`} />
                                <div className="w-5 rounded-t-md bg-orange-400/90" style={{ height: `${gpH}px` }} title={`Gross Profit: ${formatBdt(w.gp)}`} />
                            </div>
                            <span className="text-xs text-muted-foreground">{w.label}</span>
                        </div>
                    );
                })}
            </div>
            <div className="mt-3 flex items-center justify-center gap-5 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Revenue</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> COGS</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-orange-400" /> Gross profit</span>
            </div>
        </div>
    );
}

export function GrossProfitReconciliationCard({
    grossSales,
    discounts,
    returns,
    netSales,
    cogs,
    grossProfit,
    marginPct,
}: {
    grossSales: number;
    discounts: number;
    returns: number;
    netSales: number;
    cogs: number;
    grossProfit: number;
    marginPct: number | null;
}) {
    const adjustments = discounts + returns;
    const maxVal = Math.max(1, grossSales, netSales, cogs, Math.abs(grossProfit));

    const bars = [
        { label: 'Gross Sales', value: grossSales, color: 'bg-blue-600' },
        { label: 'Adjustments', value: adjustments, color: 'bg-rose-500' },
        { label: 'COGS', value: cogs, color: 'bg-amber-600' },
        { label: 'Profit', value: Math.max(0, grossProfit), color: 'bg-emerald-600' },
    ];

    return (
        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Gross Profit Reconciliation</h3>
            <div className="space-y-1.5 text-xs">
                <div className="flex justify-between"><span>Gross sales revenue</span><span className="font-mono font-semibold">{formatBdt(grossSales)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Sales discounts</span><span className="font-mono">-{formatBdt(discounts)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Return revenue adjustments</span><span className="font-mono">-{formatBdt(returns)}</span></div>
                <div className="flex justify-between border-t pt-1.5 font-semibold"><span>Net sales revenue</span><span className="font-mono">{formatBdt(netSales)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Net cost of goods sold</span><span className="font-mono">-{formatBdt(cogs)}</span></div>
                <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
                    <span>Gross profit ({marginPct !== null ? `${marginPct}%` : 'N/A'})</span>
                    <span className={grossProfit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{formatBdt(grossProfit)}</span>
                </div>
            </div>

            <div className="grid h-44 grid-cols-4 items-end gap-4 border-t pt-4">
                {bars.map((b) => {
                    const h = Math.max(8, Math.round((b.value / maxVal) * 120));
                    return (
                        <div key={b.label} className="flex flex-col items-center gap-1.5">
                            <span className="text-[11px] font-medium text-muted-foreground">{formatBdt(b.value)}</span>
                            <div className={`w-12 rounded-md ${b.color}`} style={{ height: `${h}px` }} />
                            <span className="text-xs text-muted-foreground">{b.label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export function ProductProfitabilitySimulator() {
    const [method, setMethod] = useState<'fifo' | 'weighted_average'>('fifo');
    const [price, setPrice] = useState('80');
    const [qty, setQty] = useState(120);
    const [discountPct, setDiscountPct] = useState(0);

    const sim = useMemo(() => {
        const effectivePrice = (Number(price) || 0) * (1 - discountPct / 100);
        const netRev = qty * effectivePrice;
        let cogs = 0;
        if (method === 'fifo') {
            const p1 = Math.min(100, qty);
            const p2 = Math.min(150, Math.max(0, qty - 100));
            const p3 = Math.max(0, qty - 250);
            cogs = p1 * 60 + p2 * 65 + p3 * 70;
        } else {
            cogs = qty * (29750 / 450);
        }
        const gp = netRev - cogs;
        const margin = netRev > 0 ? (gp / netRev) * 100 : 0;
        return { effectivePrice, netRev, cogs, gp, margin };
    }, [method, price, qty, discountPct]);

    return (
        <div className="space-y-4 rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-base font-semibold">Product Profitability Simulator</h3>
                    <p className="text-xs text-muted-foreground">Example inventory: 450 kg acquired for ৳29,750</p>
                </div>
                <div className="flex gap-2">
                    <Button size="sm" variant={method === 'fifo' ? 'default' : 'outline'} onClick={() => setMethod('fifo')}>FIFO</Button>
                    <Button size="sm" variant={method === 'weighted_average' ? 'default' : 'outline'} onClick={() => setMethod('weighted_average')}>Weighted Average</Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <div>
                    <label className="text-xs font-medium">Selling price per kg (BDT)</label>
                    <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1" />
                </div>
                <div>
                    <div className="flex justify-between text-xs font-medium"><span>Selling quantity</span><span>{qty} kg</span></div>
                    <input type="range" min={1} max={450} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-3 w-full accent-indigo-600" />
                </div>
                <div>
                    <div className="flex justify-between text-xs font-medium"><span>Sales discount</span><span>{discountPct}%</span></div>
                    <input type="range" min={0} max={50} value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="mt-3 w-full accent-indigo-600" />
                </div>
            </div>

            <MetricCardGrid columns={4}>
                <MetricCard title="Net Sales Revenue" value={formatBdt(sim.netRev)} icon={Wallet} variant="blue" />
                <MetricCard title="Historical COGS" value={formatBdt(sim.cogs)} icon={Layers} variant="amber" />
                <MetricCard title="Gross Profit" value={formatBdt(sim.gp)} icon={TrendingUp} variant={sim.gp < 0 ? 'rose' : 'emerald'} />
                <MetricCard title="Gross Margin" value={`${sim.margin.toFixed(2)}%`} icon={Percent} variant="violet" />
            </MetricCardGrid>

            <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={() => { setMethod('fifo'); setPrice('80'); setQty(120); setDiscountPct(0); }}>
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Example
                </Button>
            </div>
        </div>
    );
}
