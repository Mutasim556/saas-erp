import { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, CheckCircle2, XCircle, User } from 'lucide-react';

export default function AccessReview({ employees }: { employees: any[] }) {
    const [selectedId, setSelectedId] = useState<string>(employees[0]?.id ? String(employees[0].id) : '');
    const [action, setAction] = useState('Post Sale');
    const [isActive, setIsActive] = useState(true);
    const [hasShift, setHasShift] = useState(true);

    const selectedEmp = employees.find((e) => String(e.id) === selectedId);
    const allowed = isActive && (action !== 'Post Sale' || hasShift);

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Access Review', href: '/grocery/permissions/access-review' }]}>
            <Head title="Employee Effective Access Review" />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Employee Effective Access Review</h1>
                        <p className="text-xs text-muted-foreground">Understand exactly why an employee can or cannot perform a specific operation.</p>
                    </div>
                </div>

                {/* Employee Selector */}
                <div className="rounded-xl border bg-card p-4">
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">Select Employee</label>
                    <select
                        className="h-10 w-full max-w-md rounded-md border bg-background px-3 text-sm"
                        value={selectedId}
                        onChange={(e) => setSelectedId(e.target.value)}
                    >
                        {employees.length === 0 ? (
                            <option value="">No employees registered</option>
                        ) : (
                            employees.map((e) => (
                                <option key={e.id} value={e.id}>
                                    {e.name} ({e.employee_code}) — {e.role_name || 'Unassigned'}
                                </option>
                            ))
                        )}
                    </select>
                </div>

                {/* Dark Emerald Profile Banner */}
                <div className="rounded-xl bg-emerald-900 p-5 text-white shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                            <User className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="text-base font-semibold">{selectedEmp ? selectedEmp.name : 'Example Employee'}</div>
                            <div className="text-xs text-emerald-200">
                                {selectedEmp ? `${selectedEmp.employee_code} · ${selectedEmp.role_name || 'Unassigned'}` : 'No employee selected'}
                            </div>
                        </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                        <div>
                            <div className="text-emerald-200">Assigned Shop</div>
                            <div className="font-semibold">{selectedEmp?.shop_name || 'All / Unassigned'}</div>
                        </div>
                        <div>
                            <div className="text-emerald-200">Login Access</div>
                            <div className="font-semibold">{selectedEmp?.login_enabled ? 'Enabled' : 'Profile Only'}</div>
                        </div>
                        <div>
                            <div className="text-emerald-200">Account Status</div>
                            <div className="font-semibold capitalize">{selectedEmp?.status || 'active'}</div>
                        </div>
                        <div>
                            <div className="text-emerald-200">Role Management</div>
                            <div className="font-semibold">Policy Enforced</div>
                        </div>
                    </div>
                </div>

                {/* Evaluate Employee Access */}
                <div className="rounded-xl border bg-card p-5 space-y-4">
                    <h2 className="text-sm font-semibold">Evaluate Employee Access</h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium">Requested Action</label>
                            <select className="h-10 w-full rounded-md border bg-background px-2.5 text-sm" value={action} onChange={(e) => setAction(e.target.value)}>
                                <option value="Post Sale">Post Sale</option>
                                <option value="View Financial Reports">View Financial Reports</option>
                                <option value="Manage Roles">Manage Roles</option>
                            </select>
                        </div>
                        <div className="flex flex-col justify-center gap-2 text-xs">
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                                Business membership and employee login are active
                            </label>
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={hasShift} onChange={(e) => setHasShift(e.target.checked)} />
                                Employee has an eligible open cashier shift
                            </label>
                        </div>
                    </div>

                    <div className="border-t pt-4">
                        <div className={`flex items-center gap-2 text-sm font-semibold ${allowed ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {allowed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                            {allowed ? 'Access Allowed' : 'Access Denied'}
                        </div>
                        <div className="mt-2 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                                <span>Active employee account</span>
                                <Badge variant={isActive ? 'default' : 'destructive'}>{isActive ? 'Passed' : 'Failed'}</Badge>
                            </div>
                            <div className="flex justify-between">
                                <span>Eligible cashier shift</span>
                                <Badge variant={hasShift ? 'default' : 'destructive'}>{hasShift ? 'Passed' : 'Failed'}</Badge>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
