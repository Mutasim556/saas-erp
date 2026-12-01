import { Head, Link, router } from '@inertiajs/react';
import {
    CheckCircle2,
    Download,
    Edit,
    Eye,
    Layers,
    LayoutGrid,
    LayoutList,
    Plus,
    RotateCcw,
    Search,
    Sparkles,
    Tag,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { GROUP_COLOR_CLASSES, GROUP_ICON_MAP } from '../../components/CustomerGroups/CustomerGroupForm';

interface Props {
    groups: { data: any[]; total: number };
    stats: {
        total: number;
        active: number;
        assigned_customers: number;
        unassigned_customers: number;
        retail_groups: number;
        wholesale_groups: number;
    };
    filters: { search: string; status: string; pricing_preference: string; sort: string };
    canManage: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Groups', href: '/grocery/customer-groups' },
];

export default function CustomerGroupsIndex({ groups, stats, filters, canManage }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [pricing, setPricing] = useState(filters.pricing_preference);
    const [sort, setSort] = useState(filters.sort);
    const [viewMode, setViewMode] = useState<'card' | 'table'>('card');

    const applyFilters = () => {
        router.get(
            '/grocery/customer-groups',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                pricing_preference: pricing !== 'all' ? pricing : undefined,
                sort: sort !== 'order' ? sort : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setPricing('all');
        setSort('order');
        router.get('/grocery/customer-groups', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Groups" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Groups"
                    description="Dynamic business-scoped customer classification, pricing tier preferences, and member management."
                    icon={Layers}
                    accent="indigo"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            {stats.total} Groups
                        </Badge>
                    }
                    actions={
                        <>
                            {canManage && (
                                <Button variant="outline" size="sm" onClick={() => router.post('/grocery/customer-groups/import-templates')}>
                                    <Sparkles className="mr-2 h-4 w-4" />
                                    Import Templates
                                </Button>
                            )}
                            {canManage && (
                                <Button variant="outline" size="sm" asChild>
                                    <a href="/grocery/customer-groups/export">
                                        <Download className="mr-2 h-4 w-4" />
                                        Export CSV
                                    </a>
                                </Button>
                            )}
                            {canManage && (
                                <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-700" asChild>
                                    <Link href="/grocery/customer-groups/create">
                                        <Plus className="mr-2 h-4 w-4" />
                                        New Group
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <StatCard title="Total Groups" value={stats.total} subtitle="Configured" icon={Layers} color="indigo" />
                    <StatCard title="Active Groups" value={stats.active} subtitle="Available" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Assigned" value={stats.assigned_customers} subtitle="Customers in groups" icon={UserCheck} color="blue" />
                    <StatCard title="Unassigned" value={stats.unassigned_customers} subtitle="No group" icon={Users} color="amber" />
                    <StatCard title="Wholesale" value={stats.wholesale_groups} subtitle="Wholesale-tier groups" icon={Tag} color="rose" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-4">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search group name or code..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={pricing} onValueChange={setPricing}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Pricing Tiers</SelectItem>
                                <SelectItem value="retail">Retail</SelectItem>
                                <SelectItem value="wholesale">Wholesale</SelectItem>
                                <SelectItem value="inherit">Inherit</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                                <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={sort} onValueChange={setSort}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="order">Display Order</SelectItem>
                                <SelectItem value="name_asc">Name (A–Z)</SelectItem>
                                <SelectItem value="members_desc">Most Members</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={applyFilters}>Filter</Button>
                        <Button size="sm" variant="ghost" onClick={resetFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                        </Button>
                        <div className="ml-auto flex rounded-md border p-0.5">
                            <Button type="button" size="sm" variant={viewMode === 'card' ? 'secondary' : 'ghost'} className="h-7 px-2" onClick={() => setViewMode('card')}>
                                <LayoutGrid className="h-4 w-4" />
                            </Button>
                            <Button type="button" size="sm" variant={viewMode === 'table' ? 'secondary' : 'ghost'} className="h-7 px-2" onClick={() => setViewMode('table')}>
                                <LayoutList className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {groups.data.length === 0 ? (
                    <EmptyState
                        icon={Layers}
                        title="No customer groups yet"
                        description="Create a custom group or import standard Bangladesh grocery templates."
                        action={
                            canManage ? (
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={() => router.post('/grocery/customer-groups/import-templates')}>
                                        <Sparkles className="mr-2 h-4 w-4" /> Import Templates
                                    </Button>
                                    <Button asChild>
                                        <Link href="/grocery/customer-groups/create">
                                            <Plus className="mr-2 h-4 w-4" /> New Group
                                        </Link>
                                    </Button>
                                </div>
                            ) : undefined
                        }
                    />
                ) : viewMode === 'card' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {groups.data.map((group) => {
                            const IconComp = GROUP_ICON_MAP[group.icon] ?? Users;
                            const colorClass = GROUP_COLOR_CLASSES[group.color] ?? GROUP_COLOR_CLASSES.emerald;
                            return (
                                <ErpSectionCard key={group.id} title={group.name} description={group.group_code}>
                                    <div className="space-y-3 text-xs">
                                        <div className="flex items-center gap-3">
                                            <div className={`flex h-10 w-10 items-center justify-center rounded-lg border ${colorClass}`}>
                                                <IconComp className="h-5 w-5" />
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                <Badge variant="outline" className="capitalize">{group.pricing_preference}</Badge>
                                                {group.is_default && <Badge>Default</Badge>}
                                                <Badge variant="secondary">{group.customers_count} members</Badge>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between border-t pt-3">
                                            {canManage ? (
                                                <StatusSwitch
                                                    status={group.status}
                                                    url={`/grocery/customer-groups/${group.id}/status`}
                                                    label={`Toggle status for ${group.name}`}
                                                />
                                            ) : (
                                                <Badge variant="outline">{group.status}</Badge>
                                            )}
                                            <div className="flex gap-1">
                                                <Button variant="ghost" size="sm" asChild>
                                                    <Link href={`/grocery/customer-groups/${group.id}`}><Eye className="h-4 w-4" /></Link>
                                                </Button>
                                                {canManage && (
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={`/grocery/customer-groups/${group.id}/edit`}><Edit className="h-4 w-4" /></Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </ErpSectionCard>
                            );
                        })}
                    </div>
                ) : (
                    <ErpSectionCard title="Customer Groups" description={`${groups.total} groups`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b text-xs text-muted-foreground uppercase">
                                        <th className="py-3 pr-4">Group</th>
                                        <th className="py-3 pr-4">Pricing Tier</th>
                                        <th className="py-3 pr-4">Members</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {groups.data.map((group) => (
                                        <tr key={group.id} className="hover:bg-muted/30">
                                            <td className="py-3 pr-4">
                                                <div className="font-medium">
                                                    {group.name} {group.is_default && <Badge className="ml-2">Default</Badge>}
                                                </div>
                                                <div className="font-mono text-xs text-muted-foreground">{group.group_code}</div>
                                            </td>
                                            <td className="py-3 pr-4 capitalize">{group.pricing_preference}</td>
                                            <td className="py-3 pr-4 font-mono">{group.customers_count}</td>
                                            <td className="py-3 pr-4">
                                                {canManage ? (
                                                    <StatusSwitch
                                                        status={group.status}
                                                        url={`/grocery/customer-groups/${group.id}/status`}
                                                        label={`Toggle status for ${group.name}`}
                                                    />
                                                ) : (
                                                    <Badge variant="outline">{group.status}</Badge>
                                                )}
                                            </td>
                                            <td className="py-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={`/grocery/customer-groups/${group.id}`}><Eye className="h-4 w-4" /></Link>
                                                    </Button>
                                                    {canManage && (
                                                        <Button variant="ghost" size="sm" asChild>
                                                            <Link href={`/grocery/customer-groups/${group.id}/edit`}><Edit className="h-4 w-4" /></Link>
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
