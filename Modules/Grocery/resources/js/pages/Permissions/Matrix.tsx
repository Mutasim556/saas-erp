import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, Minus, Grid3X3, Search, Plus } from 'lucide-react';

export default function PermissionMatrix({ roles, registry }: { roles: any[]; registry: any[] }) {
    const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>(roles.slice(0, 4).map((r) => r.id));
    const [search, setSearch] = useState('');
    const [moduleFilter, setModuleFilter] = useState('All');
    const [diffOnly, setDiffOnly] = useState(false);

    const modules = ['All', ...Array.from(new Set(registry.map((p) => p.module)))];
    const activeRoles = roles.filter((r) => selectedRoleIds.includes(r.id));

    const toggleRole = (id: number) => {
        setSelectedRoleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const filtered = registry.filter((p) => {
        const matchMod = moduleFilter === 'All' || p.module === moduleFilter;
        const matchSearch = !search || p.label.toLowerCase().includes(search.toLowerCase()) || p.module.toLowerCase().includes(search.toLowerCase());
        if (!matchMod || !matchSearch) return false;
        if (diffOnly && activeRoles.length > 1) {
            const vals = activeRoles.map((r) => (r.permissions || []).includes(p.key));
            return !vals.every((v) => v === vals[0]);
        }
        return true;
    });

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Permission Matrix', href: '/grocery/permissions/matrix' }]}>
            <Head title="Permission Matrix" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <Grid3X3 className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold">Permission Matrix</h1>
                            <p className="text-xs text-muted-foreground">Compare selected role configurations.</p>
                        </div>
                    </div>
                    <Link href="/grocery/roles/create">
                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Create Role
                        </Button>
                    </Link>
                </div>

                {/* Role Pills & Filters */}
                <div className="space-y-3 rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">Select Roles:</span>
                        {roles.length === 0 ? (
                            <span className="text-xs text-muted-foreground">No business roles created yet.</span>
                        ) : (
                            roles.map((r) => (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => toggleRole(r.id)}
                                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                                        selectedRoleIds.includes(r.id) ? 'border-foreground bg-foreground text-background' : 'bg-background hover:bg-muted'
                                    }`}
                                >
                                    {r.name}
                                </button>
                            ))
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                            <Input placeholder="Search permissions..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 pl-8 text-xs" />
                        </div>
                        <select className="h-9 rounded-md border bg-background px-2.5 text-xs" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
                            {modules.map((m) => (
                                <option key={m} value={m}>{m === 'All' ? 'All Modules' : m}</option>
                            ))}
                        </select>
                        <Button type="button" size="sm" variant={diffOnly ? 'default' : 'outline'} onClick={() => setDiffOnly(!diffOnly)}>
                            Differences Only
                        </Button>
                    </div>
                </div>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Module</th>
                                <th className="px-4 py-3">Permission</th>
                                {activeRoles.map((r) => (
                                    <th key={r.id} className="px-4 py-3 text-center">{r.name}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filtered.map((p) => (
                                <tr key={p.key} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{p.module}</td>
                                    <td className="px-4 py-2.5 font-medium">{p.label}</td>
                                    {activeRoles.map((r) => {
                                        const has = (r.permissions || []).includes(p.key);
                                        return (
                                            <td key={r.id} className="px-4 py-2.5 text-center">
                                                {has ? (
                                                    <Check className="mx-auto h-4 w-4 text-emerald-600" />
                                                ) : (
                                                    <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" />
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
