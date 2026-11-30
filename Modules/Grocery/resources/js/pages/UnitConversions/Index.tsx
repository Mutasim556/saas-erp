import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeftRight,
    Calculator,
    Check,
    Copy,
    Download,
    Edit,
    Eye,
    LayoutGrid,
    List,
    Lock,
    Plus,
    RotateCcw,
    Search,
} from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface UnitOption {
    id: number;
    name: string;
    name_bn: string | null;
    short_name: string;
    unit_type: string;
}

interface ConversionItem {
    id: number;
    from_unit_id: number;
    to_unit_id: number;
    numerator: string;
    denominator: string;
    conversion_type: string;
    is_system_defined: boolean;
    description: string | null;
    status: string;
    from_unit?: UnitOption;
    to_unit?: UnitOption;
}

interface UnitTypeOption {
    value: string;
    label: string;
    label_bn: string;
}

interface Props {
    conversions: {
        data: ConversionItem[];
        total: number;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
        groups: number;
    };
    units: UnitOption[];
    unitTypes: UnitTypeOption[];
    filters: {
        search: string;
        unit_type: string;
        status: string;
        conversion_type: string;
    };
    can: {
        create: boolean;
        update: boolean;
        delete: boolean;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Unit Conversions', href: '/grocery/unit-conversions' },
];

function trimNum(val: string): string {
    if (!val.includes('.')) return val;
    return val.replace(/\.?0+$/, '') || '0';
}

export default function UnitConversionsIndex({
    conversions,
    stats,
    units,
    unitTypes,
    filters,
    can,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

    // Calculator state
    const [calcGroup, setCalcGroup] = useState<string>('weight');
    const [calcQty, setCalcQty] = useState<string>('1');
    const [calcFrom, setCalcFrom] = useState<string>('');
    const [calcTo, setCalcTo] = useState<string>('');
    const [calcLoading, setCalcLoading] = useState(false);
    const [calcError, setCalcError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [calcResult, setCalcResult] = useState<{
        input_quantity: string;
        converted_quantity: string;
        factor: string;
        numerator: string;
        denominator: string;
        is_rounded: boolean;
        path: string[];
        from_symbol: string;
        to_symbol: string;
    } | null>(null);

    const groupUnits = units.filter((u) => u.unit_type === calcGroup);

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/unit-conversions',
            {
                search: next.search ?? search,
                unit_type: next.unit_type ?? filters.unit_type,
                status: next.status ?? filters.status,
                conversion_type: next.conversion_type ?? filters.conversion_type,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCalculate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!calcFrom || !calcTo) {
            setCalcError('Please select both source and destination units.');
            return;
        }
        setCalcLoading(true);
        setCalcError(null);

        try {
            const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/grocery/unit-conversions/calculate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': token,
                },
                body: JSON.stringify({
                    from_unit_id: Number(calcFrom),
                    to_unit_id: Number(calcTo),
                    quantity: calcQty,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.ok) {
                setCalcResult(null);
                setCalcError(json.message || 'Conversion failed.');
            } else {
                setCalcResult(json.result);
            }
        } catch {
            setCalcError('Network error while calculating conversion.');
        } finally {
            setCalcLoading(false);
        }
    };

    const handleSwap = () => {
        const prevFrom = calcFrom;
        setCalcFrom(calcTo);
        setCalcTo(prevFrom);
        setCalcResult(null);
        setCalcError(null);
    };

    const handleCopy = () => {
        if (!calcResult) return;
        navigator.clipboard?.writeText(calcResult.converted_quantity);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const handleResetCalc = () => {
        setCalcQty('1');
        setCalcFrom('');
        setCalcTo('');
        setCalcResult(null);
        setCalcError(null);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Unit Conversions" />

            <div className="space-y-6 p-4 sm:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <ArrowLeftRight className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                                Unit Conversion Engine
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Exact measurement conversions, reverse & indirect paths, and live calculator.
                            </p>
                        </div>
                    </div>

                    {can.create && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => router.post('/grocery/unit-conversions/import-template', {}, { preserveScroll: true })}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                Import Standard Conversions
                            </Button>
                            <Button size="sm" asChild>
                                <Link href="/grocery/unit-conversions/create">
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add Conversion
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Conversions" value={stats.total} icon={ArrowLeftRight} />
                    <StatCard title="Active Conversions" value={stats.active} icon={ArrowLeftRight} />
                    <StatCard title="Inactive" value={stats.inactive} icon={ArrowLeftRight} />
                    <StatCard title="Measurement Groups" value={stats.groups} icon={Calculator} />
                </div>

                {/* Interactive Calculator */}
                <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 via-background to-background">
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Calculator className="h-5 w-5 text-emerald-600" />
                                <CardTitle className="text-base">Unit Conversion Calculator</CardTitle>
                            </div>
                            <Button type="button" variant="ghost" size="sm" onClick={handleResetCalc}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Reset
                            </Button>
                        </div>
                        <CardDescription>
                            Powered by exact BCMath rational arithmetic on the backend.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <form onSubmit={handleCalculate} className="grid gap-3 sm:grid-cols-12 sm:items-end">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Group</Label>
                                <Select
                                    value={calcGroup}
                                    onValueChange={(v) => {
                                        setCalcGroup(v);
                                        setCalcFrom('');
                                        setCalcTo('');
                                        setCalcResult(null);
                                        setCalcError(null);
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {unitTypes
                                            .filter((t) => ['weight', 'volume', 'count', 'length'].includes(t.value))
                                            .map((t) => (
                                                <SelectItem key={t.value} value={t.value}>
                                                    {t.label}
                                                </SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Quantity</Label>
                                <Input
                                    value={calcQty}
                                    onChange={(e) => setCalcQty(e.target.value)}
                                    placeholder="1"
                                />
                            </div>

                            <div className="space-y-1.5 sm:col-span-3">
                                <Label>From Unit</Label>
                                <Select value={calcFrom} onValueChange={setCalcFrom}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {groupUnits.map((u) => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} ({u.short_name})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex justify-center sm:col-span-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={handleSwap}
                                    aria-label="Swap units"
                                >
                                    <ArrowLeftRight className="h-4 w-4" />
                                </Button>
                            </div>

                            <div className="space-y-1.5 sm:col-span-3">
                                <Label>To Unit</Label>
                                <Select value={calcTo} onValueChange={setCalcTo}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {groupUnits.map((u) => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} ({u.short_name})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="sm:col-span-1">
                                <Button type="submit" className="w-full" disabled={calcLoading}>
                                    {calcLoading ? '...' : 'Go'}
                                </Button>
                            </div>
                        </form>

                        {calcError && (
                            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {calcError}
                            </div>
                        )}

                        {calcResult && (
                            <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <div className="text-lg font-semibold">
                                        {calcResult.input_quantity} {calcResult.from_symbol} ={' '}
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                            {calcResult.converted_quantity} {calcResult.to_symbol}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                        <span>Factor: {calcResult.factor}</span>
                                        <span>•</span>
                                        <span>Path: {calcResult.path.join(' → ')}</span>
                                        {calcResult.is_rounded && (
                                            <Badge variant="outline" className="text-[10px]">
                                                Rounded (exact: {calcResult.numerator}/{calcResult.denominator})
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                                    {copied ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                                    {copied ? 'Copied' : 'Copy Result'}
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Filters */}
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
                                placeholder="Search conversions..."
                                className="pl-9"
                            />
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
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

                {/* List */}
                {conversions.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <ArrowLeftRight className="mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-medium">No unit conversions found</h3>
                            <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                Import standard conversions or create a custom conversion relationship.
                            </p>
                        </CardContent>
                    </Card>
                ) : viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {conversions.data.map((conv) => (
                            <Card key={conv.id} className="transition-all hover:border-emerald-500/40 hover:shadow-md">
                                <CardContent className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="flex items-center gap-1.5 font-semibold">
                                                <span>1 {conv.from_unit?.short_name}</span>
                                                <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span>
                                                    {trimNum(conv.numerator)}
                                                    {Number(conv.denominator) !== 1 ? `/${trimNum(conv.denominator)}` : ''}{' '}
                                                    {conv.to_unit?.short_name}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {conv.from_unit?.name} to {conv.to_unit?.name}
                                            </p>
                                        </div>
                                        <StatusSwitch
                                            status={conv.status}
                                            url={`/grocery/unit-conversions/${conv.id}/status`}
                                            disabled={!can.update}
                                            label={`${conv.from_unit?.short_name} to ${conv.to_unit?.short_name}`}
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <Badge variant="outline" className="text-[11px] capitalize">
                                            {conv.from_unit?.unit_type}
                                        </Badge>
                                        <Badge variant="secondary" className="text-[11px] capitalize">
                                            {conv.conversion_type}
                                        </Badge>
                                        {conv.is_system_defined && (
                                            <Badge className="bg-amber-500/15 text-[11px] text-amber-700 dark:text-amber-300">
                                                <Lock className="mr-1 h-3 w-3" />
                                                Protected
                                            </Badge>
                                        )}
                                    </div>

                                    <div className="flex justify-end gap-1 border-t pt-2">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                            <Link href={`/grocery/unit-conversions/${conv.id}`}>
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                        {can.update && !conv.is_system_defined && (
                                            <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                <Link href={`/grocery/unit-conversions/${conv.id}/edit`}>
                                                    <Edit className="h-4 w-4" />
                                                </Link>
                                            </Button>
                                        )}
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
                                    <th className="px-4 py-3 font-medium">Source</th>
                                    <th className="px-4 py-3 font-medium">Destination</th>
                                    <th className="px-4 py-3 font-medium">Factor</th>
                                    <th className="px-4 py-3 font-medium">Type</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {conversions.data.map((conv) => (
                                    <tr key={conv.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3 font-medium">
                                            {conv.from_unit?.name} ({conv.from_unit?.short_name})
                                        </td>
                                        <td className="px-4 py-3 font-medium">
                                            {conv.to_unit?.name} ({conv.to_unit?.short_name})
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">
                                            {trimNum(conv.numerator)}
                                            {Number(conv.denominator) !== 1 ? ` / ${trimNum(conv.denominator)}` : ''}
                                        </td>
                                        <td className="px-4 py-3 capitalize">{conv.conversion_type}</td>
                                        <td className="px-4 py-3">
                                            <StatusSwitch
                                                status={conv.status}
                                                url={`/grocery/unit-conversions/${conv.id}/status`}
                                                disabled={!can.update}
                                                label={`${conv.from_unit?.short_name} to ${conv.to_unit?.short_name}`}
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                    <Link href={`/grocery/unit-conversions/${conv.id}`}>
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                                {can.update && !conv.is_system_defined && (
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                        <Link href={`/grocery/unit-conversions/${conv.id}/edit`}>
                                                            <Edit className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
