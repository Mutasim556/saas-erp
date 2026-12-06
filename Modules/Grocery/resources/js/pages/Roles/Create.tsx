import { FormEvent, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Shield, Search } from 'lucide-react';

interface PermDef {
    module: string;
    key: string;
    label: string;
    group: string;
    sensitive: boolean;
}

interface TemplateDef {
    id: string;
    name: string;
    description: string;
    permissions: string[];
}

export default function RoleCreate({ registry, templates }: { registry: PermDef[]; templates: TemplateDef[] }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [permissions, setPermissions] = useState<string[]>([]);
    const [activeModule, setActiveModule] = useState<string>('All');
    const [permSearch, setPermSearch] = useState('');

    const modules = ['All', ...Array.from(new Set(registry.map((p) => p.module)))];

    const toggle = (key: string) => {
        setPermissions((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    };

    const applyTemplate = (tplId: string) => {
        const tpl = templates.find((t) => t.id === tplId);
        if (!tpl) return;
        setName(tpl.name);
        setDescription(tpl.description);
        setPermissions(tpl.permissions);
    };

    const filtered = registry.filter((p) => {
        const matchMod = activeModule === 'All' || p.module === activeModule;
        const matchSearch = !permSearch || p.label.toLowerCase().includes(permSearch.toLowerCase()) || p.module.toLowerCase().includes(permSearch.toLowerCase());
        return matchMod && matchSearch;
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        router.post('/grocery/roles', { name, description, permissions });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Roles', href: '/grocery/roles' }, { title: 'Create', href: '/grocery/roles/create' }]}>
            <Head title="Create Role" />
            <div className="p-4 md:p-6">
                <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <Shield className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Create Role</h1>
                        <p className="text-xs text-muted-foreground">Configure role identity, module permissions, and review effective access.</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Left Panel: Role Info & Module Navigation */}
                    <div className="space-y-4 rounded-xl border bg-card p-4 lg:col-span-3">
                        <div>
                            <label className="mb-1 block text-xs font-medium">Role Name *</label>
                            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Senior Cashier" />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium">Description</label>
                            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium">Copy From Template</label>
                            <select className="h-9 w-full rounded-md border bg-background px-2 text-xs" onChange={(e) => applyTemplate(e.target.value)} defaultValue="">
                                <option value="">Select Template...</option>
                                {templates.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <div className="mb-1.5 text-xs font-semibold">Modules</div>
                            <div className="space-y-1">
                                {modules.map((m) => (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => setActiveModule(m)}
                                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs ${
                                            activeModule === m ? 'bg-emerald-600 text-white' : 'hover:bg-muted'
                                        }`}
                                    >
                                        <span>{m}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Center Panel: Permission Configuration */}
                    <div className="space-y-3 rounded-xl border bg-card p-4 lg:col-span-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="relative flex-1 min-w-[180px]">
                                <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <Input placeholder="Search permissions..." value={permSearch} onChange={(e) => setPermSearch(e.target.value)} className="h-8 pl-8 text-xs" />
                            </div>
                            <div className="flex gap-2">
                                <Button type="button" size="sm" variant="outline" onClick={() => setPermissions(Array.from(new Set([...permissions, ...filtered.map((p) => p.key)])))}>
                                    Select Visible
                                </Button>
                                <Button type="button" size="sm" variant="outline" onClick={() => setPermissions([])}>
                                    Clear All
                                </Button>
                            </div>
                        </div>

                        <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                            {filtered.map((p) => (
                                <label key={p.key} className="flex items-center justify-between rounded-lg border p-2.5 text-xs hover:bg-muted/40">
                                    <div className="flex items-center gap-2.5">
                                        <input type="checkbox" checked={permissions.includes(p.key)} onChange={() => toggle(p.key)} />
                                        <div>
                                            <div className="font-medium">{p.label}</div>
                                            <div className="text-[11px] text-muted-foreground">{p.module} · {p.group}</div>
                                        </div>
                                    </div>
                                    {p.sensitive && <Badge variant="destructive" className="text-[10px]">Sensitive</Badge>}
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Right Panel: Live Access Summary */}
                    <div className="space-y-3 rounded-xl border bg-card p-4 text-xs lg:col-span-3 h-fit">
                        <div className="text-sm font-semibold">Live Access Summary</div>
                        <div className="flex justify-between"><span>Role</span><span className="font-medium">{name || '-'}</span></div>
                        <div className="flex justify-between"><span>Granted Permissions</span><span>{permissions.length} / {registry.length}</span></div>
                        <div className="flex justify-between">
                            <span>Sensitive Permissions</span>
                            <span>{registry.filter((p) => p.sensitive && permissions.includes(p.key)).length}</span>
                        </div>
                        <div className="flex flex-col gap-2 pt-3 border-t">
                            <Button type="submit" className="w-full bg-emerald-600 text-white hover:bg-emerald-700">Save Role</Button>
                            <Link href="/grocery/roles"><Button type="button" variant="outline" className="w-full">Cancel</Button></Link>
                        </div>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
