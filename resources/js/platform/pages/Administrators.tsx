import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Users } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminRow {
    id: number;
    name: string;
    email: string;
    role: string;
    status: string;
    last_login_at: string | null;
}

export default function PlatformAdministrators({ admin, administrators }: { admin: any; administrators: AdminRow[] }) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        name: '',
        email: '',
        password: '',
        role: 'platform_admin',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/admin/administrators', {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                form.reset();
            },
        });
    };

    return (
        <PlatformLayout admin={admin} title="Platform Administrators">
            <Head title="Platform Administrators" />
            <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-700 text-white">
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">Platform Administrators</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">Manage SaaS platform control-plane accounts.</p>
                        </div>
                    </div>
                    {admin?.role === 'super_admin' && (
                        <Button size="sm" className="bg-indigo-700 text-white hover:bg-indigo-800" onClick={() => setOpen(true)}>
                            <Plus className="mr-1.5 h-4 w-4" />
                            Create Administrator
                        </Button>
                    )}
                </div>

                <div className="overflow-x-auto rounded-[14px] border bg-card">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Administrator</th>
                                <th className="px-4 py-3">Email</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {administrators.map((a) => (
                                <tr key={a.id}>
                                    <td className="px-4 py-3 font-medium">{a.name}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{a.email}</td>
                                    <td className="px-4 py-3"><Badge variant="secondary">{a.role}</Badge></td>
                                    <td className="px-4 py-3 capitalize">{a.status}</td>
                                    <td className="px-4 py-3 text-right">
                                        {admin?.role === 'super_admin' && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => router.post(`/admin/administrators/${a.id}/toggle`, {}, { preserveScroll: true })}
                                            >
                                                {a.status === 'active' ? 'Suspend' : 'Reactivate'}
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl">
                        <h3 className="text-lg font-semibold">Create Platform Administrator</h3>
                        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
                            <div className="space-y-1">
                                <Label>Full Name</Label>
                                <Input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label>Email</Label>
                                <Input type="email" required value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label>Password</Label>
                                <Input type="password" required minLength={8} value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label>Platform Role</Label>
                                <select
                                    value={form.data.role}
                                    onChange={(e) => form.setData('role', e.target.value)}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                                >
                                    <option value="platform_admin">Platform Administrator</option>
                                    <option value="support_admin">Support Administrator</option>
                                    <option value="auditor">Read-only Auditor</option>
                                    <option value="super_admin">Super Administrator</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 pt-3">
                                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                                <Button type="submit" disabled={form.processing}>Create Administrator</Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PlatformLayout>
    );
}
