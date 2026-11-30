import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Download,
    Edit,
    Eye,
    LayoutGrid,
    List,
    Plus,
    Scale,
    Search,
} from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import type { UnitTypeOption } from '../../components/Units/UnitForm';

interface UnitItem {
    id: number;
    name: string;
    name_bn: string | null;
    short_name: string;
    short_name_bn: string | null;
    code: string;
    unit_type: string;
    allow_decimal: boolean;
    decimal_precision: number;
    is_base_unit: boolean;
    description: string | null;
    color: string | null;
    status: string;
}

interface Props {
    units: {
        data: UnitItem[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        total: number;
    };
    stats: {
        total: number;
        active: number;
        decimal_enabled: number;
        base_units: number;
        archived: number;
    };
    unitTypes: UnitTypeOption[];
    filters: {
        search: string;
        unit_type: string;
        status: string;
    };
    can: {
        create: boolean;
        update: boolean;
        delete: boolean;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Measurement Units', href: '/grocery/units' },
];

export default function UnitsIndex({ units, stats, unitTypes, filters, can }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/units',
            {
                search: next.search ?? search,
                unit_type: next.unit_type ?? filters.unit_type,
                status: next.status ?? filters.status,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search });
    };

    const handleImportTemplates = () => {
        router.post('/grocery/units/import-templates', {}, { preserveScroll: true });
    };

    const handleArchive = (unit: UnitItem) => {
        router.patch(`/grocery/units/${unit.id}/archive`, {}, { preserveScroll: true });
    };

    const handleRestore = (unit: UnitItem) => {
        router.patch(`/grocery/units/${unit.id}/restore`, {}, { preserveScroll: true });
    };

    const getTypeLabel = (value: string) =>
        unitTypes.find((t) => t.value === value)?.label ?? value;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Measurement Units" />

            <div className="space-y-6 p-4 sm:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Scale className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                                Measurement Units
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Manage weight, volume, count, and packaging units for loose and packaged products.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {can.create && (
                            <>
                                <Button variant="outline" size="sm" onClick={handleImportTemplates}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Import Bangladesh Units
                                </Button>
                                <Button size="sm" asChild>
                                    <Link href="/grocery/units/create">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add Unit
                                    </Link>
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Units" value={stats.total} icon={Scale} />
                    <StatCard title="Active Units" value={stats.active} icon={Scale} />
                    <StatCard title="Decimal Enabled" value={stats.decimal_enabled} icon={Scale} />
                    <StatCard title="Base Units" value={stats.base_units} icon={Scale} />
                </div>

                {/* Filters & Search */}
                <Card>
                    <CardContent className="flex flex-col gap-4 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:max-w-sm">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search by name, symbol, or code..."
                                    className="pl-9"
                                />
                            </form>

                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant={filters.status === 'archived' ? 'secondary' : 'outline'}
                                    size="sm"
                                    onClick={() =>
                                        applyFilters({
                                            status: filters.status === 'archived' ? 'all' : 'archived',
                                        })
                                    }
                                >
                                    <Archive className="mr-1.5 h-3.5 w-3.5" />
                                    Archived ({stats.archived})
                                </Button>

                                <div className="flex rounded-lg border p-0.5">
                                    <Button
                                        type="button"
                                        variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setViewMode('grid')}
                                        aria-label="Grid view"
                                    >
                                        <LayoutGrid className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setViewMode('table')}
                                        aria-label="Table view"
                                    >
                                        <List className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Type Filter Pills */}
                        <div className="flex flex-wrap gap-1.5">
                            <Button
                                type="button"
                                size="sm"
                                variant={filters.unit_type === 'all' ? 'default' : 'outline'}
                                className="h-7 rounded-full px-3 text-xs"
                                onClick={() => applyFilters({ unit_type: 'all' })}
                            >
                                All Types
                            </Button>
                            {unitTypes.map((type) => (
                                <Button
                                    key={type.value}
                                    type="button"
                                    size="sm"
                                    variant={filters.unit_type === type.value ? 'default' : 'outline'}
                                    className="h-7 rounded-full px-3 text-xs"
                                    onClick={() => applyFilters({ unit_type: type.value })}
                                >
                                    {type.label}
                                </Button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Empty State */}
                {units.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Scale className="mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-medium">No measurement units found</h3>
                            <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                Get started by importing the 26 standard Bangladesh grocery units or creating a custom unit.
                            </p>
                            {can.create && (
                                <div className="mt-4 flex gap-2">
                                    <Button variant="outline" size="sm" onClick={handleImportTemplates}>
                                        <Download className="mr-2 h-4 w-4" />
                                        Import Bangladesh Units
                                    </Button>
                                    <Button size="sm" asChild>
                                        <Link href="/grocery/units/create">
                                            <Plus className="mr-2 h-4 w-4" />
                                            Add Unit
                                        </Link>
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ) : viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {units.data.map((unit) => (
                            <Card
                                key={unit.id}
                                className="group transition-all hover:border-emerald-500/40 hover:shadow-md"
                            >
                                <CardContent className="flex h-full flex-col justify-between p-4">
                                    <div className="space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                                    {unit.short_name}
                                                </div>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={`/grocery/units/${unit.id}`}
                                                        className="block truncate font-semibold hover:text-emerald-600"
                                                    >
                                                        {unit.name}
                                                    </Link>
                                                    {unit.name_bn && (
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {unit.name_bn}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <StatusSwitch
                                                status={unit.status}
                                                url={`/grocery/units/${unit.id}/status`}
                                                disabled={!can.update}
                                                label={unit.name}
                                            />
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            <Badge variant="outline" className="text-[11px]">
                                                {getTypeLabel(unit.unit_type)}
                                            </Badge>
                                            <Badge variant="secondary" className="font-mono text-[11px]">
                                                {unit.code}
                                            </Badge>
                                            {unit.is_base_unit && (
                                                <Badge className="bg-emerald-500/15 text-[11px] text-emerald-700 dark:text-emerald-300">
                                                    Base
                                                </Badge>
                                            )}
                                            {unit.allow_decimal && (
                                                <Badge variant="outline" className="text-[11px]">
                                                    0.{ '0'.repeat(unit.decimal_precision) }
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-4 flex items-center justify-end gap-1 border-t pt-3">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                            <Link href={`/grocery/units/${unit.id}`} aria-label="View unit">
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                        {can.update && (
                                            <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                <Link href={`/grocery/units/${unit.id}/edit`} aria-label="Edit unit">
                                                    <Edit className="h-4 w-4" />
                                                </Link>
                                            </Button>
                                        )}
                                        {can.update && unit.status !== 'archived' && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-amber-600"
                                                onClick={() => handleArchive(unit)}
                                                aria-label="Archive unit"
                                            >
                                                <Archive className="h-4 w-4" />
                                            </Button>
                                        )}
                                        {can.update && unit.status === 'archived' && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-emerald-600"
                                                onClick={() => handleRestore(unit)}
                                                aria-label="Restore unit"
                                            >
                                                <ArchiveRestore className="h-4 w-4" />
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
                                    <th className="px-4 py-3 font-medium">Unit</th>
                                    <th className="px-4 py-3 font-medium">Symbol</th>
                                    <th className="px-4 py-3 font-medium">Type</th>
                                    <th className="px-4 py-3 font-medium">Decimal</th>
                                    <th className="px-4 py-3 font-medium">Code</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {units.data.map((unit) => (
                                    <tr key={unit.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3">
                                            <div className="font-medium">{unit.name}</div>
                                            {unit.name_bn && (
                                                <div className="text-xs text-muted-foreground">{unit.name_bn}</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">{unit.short_name}</td>
                                        <td className="px-4 py-3">
                                            <Badge variant="outline">{getTypeLabel(unit.unit_type)}</Badge>
                                        </td>
                                        <td className="px-4 py-3">
                                            {unit.allow_decimal ? `Yes (${unit.decimal_precision})` : 'No'}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">{unit.code}</td>
                                        <td className="px-4 py-3">
                                            <StatusSwitch
                                                status={unit.status}
                                                url={`/grocery/units/${unit.id}/status`}
                                                disabled={!can.update}
                                                label={unit.name}
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                    <Link href={`/grocery/units/${unit.id}`}>
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                                {can.update && (
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                        <Link href={`/grocery/units/${unit.id}/edit`}>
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
