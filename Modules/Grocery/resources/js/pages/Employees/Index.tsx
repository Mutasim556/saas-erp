import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { ServerPagination } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Users, Plus, Search } from 'lucide-react';

export default function EmployeesIndex({ filters, employees }: { filters: any; employees: any }) {
    const [search, setSearch] = useState(filters?.search ?? '');
    const rows = employees?.rows ?? [];
    const pagination = employees?.pagination;

    const applySearch = () => {
        router.get('/grocery/employees', { ...filters, search, page: 1 }, { preserveState: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Employees', href: '/grocery/employees' }]}>
            <Head title="Employees" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold">Employees</h1>
                            <p className="text-xs text-muted-foreground">Manage staff profiles, login access, and workplace assignments.</p>
                        </div>
                    </div>
                    <Link href="/grocery/employees/create">
                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                            Add Employee
                        </Button>
                    </Link>
                </div>

                <div className="flex gap-2 rounded-xl border bg-card p-3">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search name, code, mobile, email..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                            className="h-9 pl-8"
                        />
                    </div>
                    <Button variant="outline" size="sm" onClick={applySearch}>Search</Button>
                </div>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Code</th>
                                <th className="px-4 py-3">Name</th>
                                <th className="px-4 py-3">Designation</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Primary Shop</th>
                                <th className="px-4 py-3">Login</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.length === 0 ? (
                                <tr><td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">No employees found.</td></tr>
                            ) : (
                                rows.map((r: any) => (
                                    <tr key={r.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5 font-mono text-xs">{r.employee_code}</td>
                                        <td className="px-4 py-2.5 font-medium">{r.name}</td>
                                        <td className="px-4 py-2.5">{r.designation || '-'}</td>
                                        <td className="px-4 py-2.5">{r.role_name || '-'}</td>
                                        <td className="px-4 py-2.5">{r.shop_name || '-'}</td>
                                        <td className="px-4 py-2.5"><Badge variant="outline">{r.login_enabled ? 'Enabled' : 'Profile Only'}</Badge></td>
                                        <td className="px-4 py-2.5"><Badge>{r.status}</Badge></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {pagination && (
                        <div className="border-t p-3">
                            <ServerPagination
                                meta={pagination}
                                onPageChange={(page: number) => router.get('/grocery/employees', { ...filters, page }, { preserveState: true })}
                                onPerPageChange={(per_page: number) => router.get('/grocery/employees', { ...filters, per_page, page: 1 }, { preserveState: true })}
                            />
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
