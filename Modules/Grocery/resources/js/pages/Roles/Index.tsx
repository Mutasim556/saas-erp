import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Shield, Plus, Grid3X3, Users, KeyRound, LayoutTemplate, Layers } from 'lucide-react';

export default function RolesIndex({
    roles,
    templates,
    registry,
    registryCount,
}: {
    roles: any[];
    templates: any[];
    registry: any[];
    registryCount: number;
}) {
    const [tab, setTab] = useState<'roles' | 'templates' | 'registry'>('roles');

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Roles & Permissions', href: '/grocery/roles' }]}>
            <Head title="Roles & Permissions" />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Shield className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Roles & Permissions</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Create, customize and manage business access policies.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => setTab('templates')}>
                            <LayoutTemplate className="mr-1.5 h-3.5 w-3.5" />
                            Browse Templates
                        </Button>
                        <Link href="/grocery/permissions/matrix">
                            <Button variant="outline" size="sm">
                                <Grid3X3 className="mr-1.5 h-3.5 w-3.5" />
                                Permission Matrix
                            </Button>
                        </Link>
                        <Link href="/grocery/roles/create">
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Create Role
                            </Button>
                        </Link>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Total Business Roles" value={String(roles.length)} subtitle="Configured roles" icon={Shield} variant="indigo" />
                    <MetricCard title="Role Templates" value={String(templates.length)} subtitle="Approved presets" icon={LayoutTemplate} variant="teal" />
                    <MetricCard title="Custom Roles" value={String(roles.filter((r) => !r.is_system).length)} subtitle="Business-defined" icon={Layers} variant="violet" />
                    <MetricCard title="Assigned Employees" value={String(roles.reduce((a, r) => a + (r.employee_count || 0), 0))} subtitle="Across all roles" icon={Users} variant="emerald" />
                    <MetricCard title="Unassigned Roles" value={String(roles.filter((r) => (r.employee_count || 0) === 0).length)} subtitle="0 assigned staff" icon={Shield} variant="amber" />
                    <MetricCard title="Permission Registry" value={String(registryCount)} subtitle="Granular capabilities" icon={KeyRound} variant="blue" />
                </MetricCardGrid>

                <div className="flex gap-1.5 border-b pb-2">
                    {[
                        { id: 'roles', label: 'Business Roles' },
                        { id: 'templates', label: `Role Templates (${templates.length})` },
                        { id: 'registry', label: `Permission Registry (${registryCount})` },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id as any)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                tab === t.id ? 'border-emerald-600 bg-emerald-600 text-white' : 'bg-card hover:bg-muted'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {tab === 'roles' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {roles.length === 0 ? (
                            <div className="col-span-full rounded-xl border bg-card p-10 text-center text-xs text-muted-foreground">
                                No custom roles created yet. Click <strong>Create Role</strong> or browse <strong>Role Templates</strong>.
                            </div>
                        ) : (
                            roles.map((r) => (
                                <div key={r.id} className="rounded-xl border bg-card p-4 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-semibold">{r.name}</h3>
                                        <Badge variant="outline">{r.is_system ? 'System' : 'Custom'}</Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">{r.description || 'No description'}</p>
                                    <div className="mt-3 flex gap-3 text-xs text-muted-foreground">
                                        <span>{r.permission_count} permissions</span>
                                        <span>{r.employee_count} employees</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {tab === 'templates' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {templates.map((t) => (
                            <div key={t.id} className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-sm">
                                <div>
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-semibold">{t.name}</h3>
                                        <Badge variant="outline">{t.permissions.length} perms</Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                                </div>
                                <div className="mt-4 flex justify-end">
                                    <Link href={`/grocery/roles/create?template=${t.id}`}>
                                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">Use Template</Button>
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {tab === 'registry' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-2.5">Module</th>
                                    <th className="px-4 py-2.5">Permission</th>
                                    <th className="px-4 py-2.5">Capability Group</th>
                                    <th className="px-4 py-2.5">Sensitivity</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {registry.map((p) => (
                                    <tr key={p.key} className="hover:bg-muted/30">
                                        <td className="px-4 py-2 text-xs text-muted-foreground">{p.module}</td>
                                        <td className="px-4 py-2 font-medium">{p.label}</td>
                                        <td className="px-4 py-2 text-xs">{p.group}</td>
                                        <td className="px-4 py-2">
                                            <Badge variant={p.sensitive ? 'destructive' : 'outline'}>
                                                {p.sensitive ? 'Sensitive' : 'Standard'}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
