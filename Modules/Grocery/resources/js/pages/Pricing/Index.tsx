import { Head, Link, router } from '@inertiajs/react';
import { Calculator, DollarSign, Search } from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    variants: {
        data: Array<{
            id: number;
            name: string;
            sku: string | null;
            base_unit?: { short_name: string };
        }>;
        total: number;
    };
    stats: {
        variants: number;
        policies: number;
        pending_approvals: number;
    };
    filters: { search: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Product Pricing', href: '/grocery/pricing' },
];

export default function PricingIndex({ variants, stats, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [cost, setCost] = useState('100');
    const [method, setMethod] = useState('markup_percentage');
    const [value, setValue] = useState('20');
    const [rounding, setRounding] = useState('nearest_taka');
    const [calcError, setCalcError] = useState<string | null>(null);
    const [calcResult, setCalcResult] = useState<{
        rounded_price: string;
        estimated_markup_pct: string | null;
        estimated_margin_pct: string | null;
    } | null>(null);

    const handleCalculate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCalcError(null);
        const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/pricing/calculate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token },
            body: JSON.stringify({ cost, method, value, rounding }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
            setCalcResult(null);
            setCalcError(json.message || 'Calculation failed.');
        } else {
            setCalcResult(json.result);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Product Pricing" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <DollarSign className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">Product Pricing</h1>
                            <p className="text-sm text-muted-foreground">
                                Dynamic retail and wholesale pricing policies (BDT). Purchase costs come from future posted purchases.
                            </p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/pricing-policies">Policies ({stats.policies})</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/price-approvals">Approvals ({stats.pending_approvals})</Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard title="Inventory Variants" value={stats.variants} icon={DollarSign} />
                    <StatCard title="Active Policies" value={stats.policies} icon={Calculator} />
                    <StatCard title="Pending Approvals" value={stats.pending_approvals} icon={DollarSign} />
                </div>

                {/* Simulation Calculator */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Pricing Policy Simulator</CardTitle>
                        <CardDescription>
                            Simulate suggested selling prices using hypothetical BDT costs (does not mutate records).
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <form onSubmit={handleCalculate} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                            <div className="space-y-1">
                                <Label className="text-xs">Hypothetical Cost (BDT)</Label>
                                <Input value={cost} onChange={(e) => setCost(e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Method</Label>
                                <Select value={method} onValueChange={setMethod}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="markup_percentage">Markup %</SelectItem>
                                        <SelectItem value="target_margin">Target Margin %</SelectItem>
                                        <SelectItem value="fixed_profit">Fixed Profit (BDT)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Value</Label>
                                <Input value={value} onChange={(e) => setValue(e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Rounding</Label>
                                <Select value={rounding} onValueChange={setRounding}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">None</SelectItem>
                                        <SelectItem value="nearest_paisa">Nearest Paisa</SelectItem>
                                        <SelectItem value="nearest_taka">Nearest Taka</SelectItem>
                                        <SelectItem value="ceil_1">Round Up 1 BDT</SelectItem>
                                        <SelectItem value="ceil_5">Round Up 5 BDT</SelectItem>
                                        <SelectItem value="ceil_10">Round Up 10 BDT</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button type="submit">Simulate</Button>
                        </form>

                        {calcError && <p className="text-sm text-destructive">{calcError}</p>}
                        {calcResult && (
                            <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-muted/20 p-3 text-sm">
                                <span>
                                    Suggested Price: <strong className="text-emerald-600">{calcResult.rounded_price} BDT</strong>
                                </span>
                                {calcResult.estimated_markup_pct && (
                                    <Badge variant="outline">Markup: {calcResult.estimated_markup_pct}%</Badge>
                                )}
                                {calcResult.estimated_margin_pct && (
                                    <Badge variant="secondary">Margin: {calcResult.estimated_margin_pct}%</Badge>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/grocery/pricing', { search }, { preserveState: true, replace: true });
                    }}
                    className="relative max-w-sm"
                >
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search variants or SKUs..."
                        className="pl-9"
                    />
                </form>

                <Card className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">Variant</th>
                                <th className="px-4 py-3 font-medium">SKU</th>
                                <th className="px-4 py-3 font-medium">Base Unit</th>
                                <th className="px-4 py-3 font-medium">Cost Basis</th>
                                <th className="px-4 py-3 font-medium">Retail / Wholesale</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {variants.data.map((v) => (
                                <tr key={v.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-3 font-medium">{v.name}</td>
                                    <td className="px-4 py-3 font-mono text-xs">{v.sku ?? '—'}</td>
                                    <td className="px-4 py-3">{v.base_unit?.short_name ?? '—'}</td>
                                    <td className="px-4 py-3">
                                        <Badge variant="outline">Cost Unavailable</Badge>
                                    </td>
                                    <td className="px-4 py-3">
                                        <Badge variant="secondary">Price Not Configured</Badge>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </AppLayout>
    );
}
