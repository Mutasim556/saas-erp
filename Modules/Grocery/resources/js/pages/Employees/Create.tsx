import { FormEvent, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserPlus, CheckCircle2 } from 'lucide-react';

const STEPS = [
    { id: 1, label: '1. Personal Info' },
    { id: 2, label: '2. Employment' },
    { id: 3, label: '3. Login Account' },
    { id: 4, label: '4. Roles' },
    { id: 5, label: '5. Workplaces' },
    { id: 6, label: '6. Review' },
];

export default function EmployeeCreate({ options }: { options: { roles: any[]; shops: any[] } }) {
    const [step, setStep] = useState(1);
    const [accessScope, setAccessScope] = useState<'unassigned' | 'specific' | 'business'>('specific');
    const [form, setForm] = useState({
        name: '',
        employee_code: '',
        mobile: '',
        email: '',
        designation: '',
        department: '',
        employment_type: 'full_time',
        joining_date: '',
        role_id: '',
        primary_shop_id: '',
        login_enabled: false,
        password: '',
    });

    const selectedRole = options.roles.find((r) => String(r.id) === form.role_id);
    const selectedShop = options.shops.find((s) => String(s.id) === form.primary_shop_id);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        router.post('/grocery/employees', form);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Employees', href: '/grocery/employees' }, { title: 'Create', href: '/grocery/employees/create' }]}>
            <Head title="Create Employee" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                        <UserPlus className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Create Employee</h1>
                        <p className="text-xs text-muted-foreground sm:text-sm">
                            Register an employee and configure independent ERP access.
                        </p>
                    </div>
                </div>

                {/* 6-Step Progress Bar */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {STEPS.map((s) => (
                        <button
                            key={s.id}
                            type="button"
                            onClick={() => setStep(s.id)}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                                step === s.id
                                    ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                                    : 'bg-card text-foreground hover:bg-muted'
                            }`}
                        >
                            {s.label}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        {/* Left 8 Columns */}
                        <div className="rounded-xl border bg-card p-5 lg:col-span-8">
                            {step === 1 && (
                                <div className="space-y-4">
                                    <h2 className="text-base font-semibold">Personal Information</h2>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Full Name *</label>
                                            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rahim Uddin" />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Employee Code</label>
                                            <Input placeholder="Auto-generated if blank" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Mobile Number</label>
                                            <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Email Address</label>
                                            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 2 && (
                                <div className="space-y-4">
                                    <h2 className="text-base font-semibold">Employment Information</h2>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Designation</label>
                                            <Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Cashier" />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Department</label>
                                            <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="e.g. Sales & POS" />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Employment Type</label>
                                            <select className="h-10 w-full rounded-md border bg-background px-2.5 text-sm" value={form.employment_type} onChange={(e) => setForm({ ...form, employment_type: e.target.value })}>
                                                <option value="full_time">Full Time</option>
                                                <option value="part_time">Part Time</option>
                                                <option value="contract">Contractual</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Joining Date</label>
                                            <Input type="date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 3 && (
                                <div className="space-y-4">
                                    <h2 className="text-base font-semibold">Login Account</h2>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() => setForm({ ...form, login_enabled: false })}
                                            className={`rounded-xl border p-3 text-left text-xs ${!form.login_enabled ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                                        >
                                            <div className="font-semibold">Profile Only</div>
                                            <div className="text-muted-foreground">Employee record without ERP login.</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setForm({ ...form, login_enabled: true })}
                                            className={`rounded-xl border p-3 text-left text-xs ${form.login_enabled ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                                        >
                                            <div className="font-semibold">Independent ERP Login</div>
                                            <div className="text-muted-foreground">Employee authenticates with own account.</div>
                                        </button>
                                    </div>
                                    {form.login_enabled && (
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Initial Password (min 6 chars)</label>
                                            <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                                        </div>
                                    )}
                                </div>
                            )}

                            {step === 4 && (
                                <div className="space-y-4">
                                    <h2 className="text-base font-semibold">Roles</h2>
                                    <div>
                                        <label className="mb-1 block text-xs font-medium">Assigned Role</label>
                                        <select className="h-10 w-full rounded-md border bg-background px-2.5 text-sm" value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>
                                            <option value="">Select Role</option>
                                            {options.roles.map((r) => (
                                                <option key={r.id} value={r.id}>{r.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {step === 5 && (
                                <div className="space-y-4">
                                    <div>
                                        <h2 className="text-base font-semibold">Workplace Assignments</h2>
                                        <p className="text-xs text-muted-foreground">Select the shops, warehouses and registers this employee may access.</p>
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium">Access Scope</label>
                                        <div className="grid grid-cols-3 gap-2">
                                            {[
                                                { id: 'unassigned', label: 'Unassigned' },
                                                { id: 'specific', label: 'Specific Workplaces' },
                                                { id: 'business', label: 'Business-Wide' },
                                            ].map((sc) => (
                                                <button
                                                    key={sc.id}
                                                    type="button"
                                                    onClick={() => setAccessScope(sc.id as any)}
                                                    className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                                                        accessScope === sc.id ? 'border-emerald-600 bg-emerald-50/50 text-emerald-700 dark:bg-emerald-950/30' : ''
                                                    }`}
                                                >
                                                    {sc.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-medium">Authorized Shops</label>
                                            <div className="space-y-1.5">
                                                {(options.shops.length > 0 ? options.shops : [{ id: 1, name: 'Main Shop' }]).map((s) => (
                                                    <label key={s.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.primary_shop_id === String(s.id)}
                                                            onChange={() => setForm({ ...form, primary_shop_id: String(s.id) })}
                                                        />
                                                        <span>{s.name}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-medium">Authorized Warehouses</label>
                                            <div className="space-y-1.5">
                                                <label className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                                                    <input type="checkbox" defaultChecked />
                                                    <span>Main Warehouse</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Primary Shop</label>
                                            <select className="h-10 w-full rounded-md border bg-background px-2.5 text-sm" value={form.primary_shop_id} onChange={(e) => setForm({ ...form, primary_shop_id: e.target.value })}>
                                                <option value="">No Workplace Assigned</option>
                                                {options.shops.map((s) => (
                                                    <option key={s.id} value={s.id}>{s.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">Default Warehouse</label>
                                            <select className="h-10 w-full rounded-md border bg-background px-2.5 text-sm">
                                                <option value="main">Main Warehouse</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium">Allowed Cash Registers</label>
                                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                                            ✓ Register 01 — {selectedShop?.name || 'Main Shop'}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 6 && (
                                <div className="space-y-3 text-xs">
                                    <h2 className="text-base font-semibold">Review & Save</h2>
                                    <div className="rounded-lg border bg-muted/20 p-4 space-y-1.5">
                                        <div><strong>Name:</strong> {form.name || '-'}</div>
                                        <div><strong>Designation:</strong> {form.designation || '-'}</div>
                                        <div><strong>Login Access:</strong> {form.login_enabled ? 'Independent ERP Login' : 'Profile Only'}</div>
                                        <div><strong>Role:</strong> {selectedRole?.name || 'Unassigned'}</div>
                                        <div><strong>Primary Shop:</strong> {selectedShop?.name || 'No Workplace Assigned'}</div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right 4 Columns: Live Employee Preview */}
                        <div className="space-y-3 rounded-xl border bg-card p-4 lg:col-span-4 h-fit">
                            <div className="rounded-xl bg-emerald-900 p-4 text-white">
                                <div className="text-[10px] uppercase tracking-wider text-emerald-200">Live Employee Preview</div>
                                <div className="mt-1 text-lg font-semibold">{form.name || 'New Employee'}</div>
                                <div className="text-xs text-emerald-100">
                                    {form.designation || 'Staff'} · {selectedShop?.name || 'Unassigned'}
                                </div>
                            </div>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between border-b pb-1.5"><span>Login Account</span><span className="font-medium">{form.login_enabled ? 'Enabled' : 'Profile Only'}</span></div>
                                <div className="flex justify-between border-b pb-1.5"><span>Assigned Role</span><span className="font-medium">{selectedRole?.name || 'None'}</span></div>
                                <div className="flex justify-between border-b pb-1.5"><span>Primary Shop</span><span className="font-medium">{selectedShop?.name || 'None'}</span></div>
                                <div className="flex justify-between"><span>Access Scope</span><span className="font-medium capitalize">{accessScope}</span></div>
                            </div>
                            <div className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Configuration ready
                            </div>
                        </div>
                    </div>

                    {/* Permanent Footer */}
                    <div className="flex flex-col gap-2 rounded-xl border bg-card px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-muted-foreground">Step {step} of 6 — {STEPS[step - 1].label}</span>
                        <div className="flex gap-2">
                            <Link href="/grocery/employees"><Button type="button" variant="outline" size="sm">Cancel</Button></Link>
                            {step > 1 && (
                                <Button type="button" variant="outline" size="sm" onClick={() => setStep(step - 1)}>Previous</Button>
                            )}
                            {step < 6 ? (
                                <Button type="button" size="sm" className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => setStep(step + 1)}>Continue</Button>
                            ) : (
                                <Button type="submit" size="sm" className="bg-emerald-700 text-white hover:bg-emerald-800">Save Employee Profile</Button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
