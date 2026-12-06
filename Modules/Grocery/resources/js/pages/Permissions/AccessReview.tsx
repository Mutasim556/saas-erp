import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    Clock3,
    Info,
    KeyRound,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
    ShieldCheck,
    ShieldQuestion,
    ShieldX,
    User,
    UserCheck,
    Users,
    XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

type AccessDecision = 'not_evaluated' | 'allowed' | 'denied' | 'approval_required' | 'context_required' | 'unavailable';
type CheckStatus = 'passed' | 'failed' | 'not_applicable' | 'not_evaluated' | 'unknown';

interface AccessCheck {
    key: string;
    label: string;
    status: CheckStatus;
    explanation: string;
    sourceLabel: string | null;
}

interface AccessReviewResult {
    employeeId: string;
    actionKey: string;
    decision: AccessDecision;
    checks: AccessCheck[];
    evaluatedAt: string;
    contextSummary: Record<string, string | null>;
}

interface EmployeeRow {
    id: number;
    name: string;
    employee_code?: string;
    designation?: string;
    role_name?: string;
    status?: string;
    user_id?: number | null;
    primary_shop_name?: string | null;
}

interface ActionMeta {
    key: string;
    module: string;
    label: string;
    requires_shop: boolean;
    requires_warehouse: boolean;
    requires_shift: boolean;
}

interface Props {
    employees: EmployeeRow[];
    kpis: {
        total_employees: number;
        login_enabled: number;
        assigned_roles: number;
        workplace_assigned: number;
        suspended: number;
        access_issues: number;
    };
    shops: Array<{ id: number; name: string }>;
    warehouses: Array<{ id: number; name: string }>;
    actions: ActionMeta[];
}

export default function AccessReview({ employees, kpis, shops, warehouses, actions }: Props) {
    const { t } = useLocalization();
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
    const [employeeSearch, setEmployeeSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);

    const [selectedModule, setSelectedModule] = useState<string>('All');
    const [selectedActionKey, setSelectedActionKey] = useState<string>(actions[0]?.key ?? '');
    const [selectedShopId, setSelectedShopId] = useState<string>('');
    const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');

    const [evaluating, setEvaluating] = useState(false);
    const [result, setResult] = useState<AccessReviewResult | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const activeRequestRef = useRef<number>(0);

    const selectedEmployee = useMemo(
        () => employees.find((e) => String(e.id) === selectedEmployeeId) ?? null,
        [employees, selectedEmployeeId],
    );

    const filteredEmployees = useMemo(() => {
        const q = employeeSearch.trim().toLowerCase();
        if (!q) return employees;
        return employees.filter(
            (e) =>
                e.name.toLowerCase().includes(q) ||
                (e.employee_code ?? '').toLowerCase().includes(q) ||
                (e.role_name ?? '').toLowerCase().includes(q) ||
                (e.designation ?? '').toLowerCase().includes(q),
        );
    }, [employees, employeeSearch]);

    const modules = useMemo(() => ['All', ...Array.from(new Set(actions.map((a) => a.module)))], [actions]);

    const filteredActions = useMemo(
        () => (selectedModule === 'All' ? actions : actions.filter((a) => a.module === selectedModule)),
        [actions, selectedModule],
    );

    const currentAction = useMemo(
        () => actions.find((a) => a.key === selectedActionKey) ?? null,
        [actions, selectedActionKey],
    );

    const handleSelectEmployee = (empId: string) => {
        setSelectedEmployeeId(empId);
        setDropdownOpen(false);
        setResult(null);
        setErrorMsg(null);
        activeRequestRef.current += 1;
    };

    const handleEvaluate = async () => {
        if (!selectedEmployee || !selectedActionKey) return;
        const reqId = ++activeRequestRef.current;
        setEvaluating(true);
        setErrorMsg(null);

        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
            const res = await fetch('/grocery/permissions/access-review/evaluate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    employee_id: Number(selectedEmployee.id),
                    action_key: selectedActionKey,
                    shop_id: selectedShopId ? Number(selectedShopId) : null,
                    warehouse_id: selectedWarehouseId ? Number(selectedWarehouseId) : null,
                }),
            });

            if (reqId !== activeRequestRef.current) return;

            if (!res.ok) {
                throw new Error(`Evaluation failed (${res.status})`);
            }

            const data: AccessReviewResult = await res.json();
            if (reqId === activeRequestRef.current) {
                setResult(data);
            }
        } catch (err) {
            if (reqId === activeRequestRef.current) {
                setErrorMsg(err instanceof Error ? err.message : 'Unable to evaluate access.');
            }
        } finally {
            if (reqId === activeRequestRef.current) {
                setEvaluating(false);
            }
        }
    };

    const handleReset = () => {
        setSelectedEmployeeId('');
        setSelectedShopId('');
        setSelectedWarehouseId('');
        setResult(null);
        setErrorMsg(null);
        activeRequestRef.current += 1;
    };

    const decision: AccessDecision = result?.decision ?? 'not_evaluated';

    const decisionMeta = {
        not_evaluated: {
            label: t('access_review.not_evaluated'),
            classes: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
            Icon: ShieldQuestion,
        },
        allowed: {
            label: t('access_review.allowed'),
            classes: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
            Icon: ShieldCheck,
        },
        denied: {
            label: t('access_review.denied'),
            classes: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
            Icon: ShieldX,
        },
        context_required: {
            label: t('access_review.context_required'),
            classes: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
            Icon: Info,
        },
        approval_required: {
            label: 'Approval Required',
            classes: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
            Icon: Clock3,
        },
        unavailable: {
            label: 'Unavailable',
            classes: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
            Icon: ShieldAlert,
        },
    }[decision];

    const DecisionIcon = decisionMeta.Icon;

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery/dashboard' },
                { title: t('access_review.title'), href: '/grocery/permissions/access-review' },
            ]}
        >
            <Head title={t('access_review.title')} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                {/* Row 1: Page Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
                            <ShieldCheck className="h-6 w-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('access_review.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">{t('access_review.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-1.5 h-4 w-4" />
                            Refresh
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/employees">Manage Employees</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/permissions/matrix">Permission Matrix</Link>
                        </Button>
                    </div>
                </div>

                {/* Row 2: 6 KPI Cards */}
                <MetricCardGrid columns={3}>
                    <MetricCard title="Total Employees" value={kpis.total_employees} icon={Users} variant="indigo" />
                    <MetricCard title="Login-Enabled Employees" value={kpis.login_enabled} icon={KeyRound} variant="emerald" />
                    <MetricCard title="Assigned Roles" value={kpis.assigned_roles} icon={UserCheck} variant="violet" />
                    <MetricCard title="Workplace-Assigned" value={kpis.workplace_assigned} icon={Building2} variant="blue" />
                    <MetricCard title="Suspended Accounts" value={kpis.suspended} icon={ShieldX} variant="rose" />
                    <MetricCard title="Access Issues" value={kpis.access_issues} icon={AlertTriangle} variant="amber" />
                </MetricCardGrid>

                {/* Row 3: Empty State OR Evaluation Workspace */}
                {employees.length === 0 ? (
                    <Card className="rounded-[14px]">
                        <CardContent className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                                <Users className="h-6 w-6 text-muted-foreground" />
                            </div>
                            <h2 className="text-lg font-semibold">{t('access_review.no_employees_title')}</h2>
                            <p className="max-w-md text-sm text-muted-foreground">{t('access_review.no_employees_desc')}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                                <Button asChild>
                                    <Link href="/grocery/employees/create">Add Employee</Link>
                                </Button>
                                <Button variant="outline" asChild>
                                    <Link href="/grocery/roles">Manage Roles & Permissions</Link>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        {/* Selection & Review Context */}
                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <CardTitle className="text-base">{t('access_review.select_employee')} & Review Context</CardTitle>
                                <CardDescription>
                                    Select an authorized employee and target operation to evaluate real backend permissions.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                                    {/* Searchable Employee Selector */}
                                    <div className="relative">
                                        <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                            {t('access_review.select_employee')}
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setDropdownOpen((o) => !o)}
                                            className="flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background px-3 text-left text-sm"
                                        >
                                            <span className="truncate">
                                                {selectedEmployee
                                                    ? `${selectedEmployee.name} (${selectedEmployee.employee_code ?? selectedEmployee.id})`
                                                    : t('access_review.select_employee')}
                                            </span>
                                            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                                        </button>
                                        {dropdownOpen && (
                                            <div className="absolute z-30 mt-1 w-full rounded-xl border bg-popover p-2 shadow-lg">
                                                <Input
                                                    value={employeeSearch}
                                                    onChange={(e) => setEmployeeSearch(e.target.value)}
                                                    placeholder="Search name, code, role..."
                                                    className="mb-2 h-9"
                                                />
                                                <div className="max-h-56 overflow-y-auto divide-y">
                                                    {filteredEmployees.length === 0 ? (
                                                        <div className="p-2 text-xs text-muted-foreground">No matching employees</div>
                                                    ) : (
                                                        filteredEmployees.map((emp) => (
                                                            <button
                                                                key={emp.id}
                                                                type="button"
                                                                onClick={() => handleSelectEmployee(String(emp.id))}
                                                                className="flex w-full flex-col px-2 py-1.5 text-left text-sm hover:bg-muted"
                                                            >
                                                                <span className="font-medium">{emp.name}</span>
                                                                <span className="text-xs text-muted-foreground">
                                                                    {emp.employee_code ?? `#${emp.id}`} · {emp.role_name ?? 'Unassigned'} · {emp.status ?? 'active'}
                                                                </span>
                                                            </button>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Module */}
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Module</label>
                                        <select
                                            value={selectedModule}
                                            onChange={(e) => {
                                                const mod = e.target.value;
                                                setSelectedModule(mod);
                                                const first = (mod === 'All' ? actions : actions.filter((a) => a.module === mod))[0];
                                                if (first) setSelectedActionKey(first.key);
                                                setResult(null);
                                            }}
                                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                        >
                                            {modules.map((m) => (
                                                <option key={m} value={m}>
                                                    {m}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Requested Action */}
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Requested Action</label>
                                        <select
                                            value={selectedActionKey}
                                            onChange={(e) => {
                                                setSelectedActionKey(e.target.value);
                                                setResult(null);
                                            }}
                                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                        >
                                            {filteredActions.map((a) => (
                                                <option key={a.key} value={a.key}>
                                                    {a.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Shop (when relevant) */}
                                    {currentAction?.requires_shop && (
                                        <div>
                                            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Shop</label>
                                            <select
                                                value={selectedShopId}
                                                onChange={(e) => {
                                                    setSelectedShopId(e.target.value);
                                                    setResult(null);
                                                }}
                                                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="">Select Shop...</option>
                                                {shops.map((s) => (
                                                    <option key={s.id} value={s.id}>
                                                        {s.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {/* Warehouse (when relevant) */}
                                    {currentAction?.requires_warehouse && (
                                        <div>
                                            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Warehouse</label>
                                            <select
                                                value={selectedWarehouseId}
                                                onChange={(e) => {
                                                    setSelectedWarehouseId(e.target.value);
                                                    setResult(null);
                                                }}
                                                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="">Select Warehouse...</option>
                                                {warehouses.map((w) => (
                                                    <option key={w.id} value={w.id}>
                                                        {w.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center justify-end gap-2 border-t pt-4">
                                    <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                                        <RotateCcw className="mr-1.5 h-4 w-4" />
                                        Reset
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={!selectedEmployee || evaluating}
                                        onClick={handleEvaluate}
                                    >
                                        <ShieldCheck className="mr-1.5 h-4 w-4" />
                                        {evaluating ? 'Evaluating...' : t('access_review.evaluate')}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Selected Employee Profile Banner */}
                        {selectedEmployee && (
                            <div
                                className="flex flex-col justify-between gap-4 rounded-[14px] p-6 text-white sm:flex-row sm:items-center"
                                style={{ background: 'linear-gradient(135deg, #064E3B 0%, #115E59 100%)' }}
                            >
                                <div className="flex items-center gap-4">
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/15">
                                        <User className="h-7 w-7" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-semibold">{selectedEmployee.name}</h2>
                                        <p className="text-xs text-teal-100">
                                            {selectedEmployee.employee_code ?? `#${selectedEmployee.id}`} · {selectedEmployee.designation ?? 'Staff'} · Role: {selectedEmployee.role_name ?? 'Unassigned'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-3 text-xs text-teal-100">
                                    <span className="rounded-full bg-white/15 px-3 py-1">
                                        Status: {selectedEmployee.status ?? 'active'}
                                    </span>
                                    <span className="rounded-full bg-white/15 px-3 py-1">
                                        Login: {selectedEmployee.user_id ? 'Enabled' : 'Profile Only'}
                                    </span>
                                    <span className="rounded-full bg-white/15 px-3 py-1">
                                        Primary Shop: {selectedEmployee.primary_shop_name ?? 'Unassigned'}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Detailed Authorization Results */}
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                            <Card className="rounded-[14px] lg:col-span-8">
                                <CardHeader>
                                    <CardTitle className="text-base">Authorization Checks</CardTitle>
                                    <CardDescription>
                                        Real backend policy evaluation for the selected employee and context.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {errorMsg && (
                                        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                                            {errorMsg}
                                        </div>
                                    )}
                                    {!result ? (
                                        <div className="py-10 text-center text-sm text-muted-foreground">
                                            {t('access_review.not_evaluated')} — Select an employee and click {t('access_review.evaluate')}.
                                        </div>
                                    ) : (
                                        <div className="divide-y">
                                            {result.checks.map((chk) => (
                                                <div key={chk.key} className="flex items-start justify-between gap-4 py-3.5">
                                                    <div>
                                                        <div className="text-sm font-medium">{chk.label}</div>
                                                        <div className="text-xs text-muted-foreground">{chk.explanation}</div>
                                                        {chk.sourceLabel && (
                                                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                                                                Source: {chk.sourceLabel}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium capitalize">
                                                        {chk.status === 'passed' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                                                        {chk.status === 'failed' && <XCircle className="h-3.5 w-3.5 text-rose-600" />}
                                                        {chk.status.replace('_', ' ')}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="rounded-[14px] lg:col-span-4">
                                <CardHeader>
                                    <CardTitle className="text-base">Authorization Decision</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className={`rounded-xl border p-5 ${decisionMeta.classes}`}>
                                        <div className="flex items-center gap-2.5">
                                            <DecisionIcon className="h-6 w-6" />
                                            <span className="text-lg font-semibold">{decisionMeta.label}</span>
                                        </div>
                                        <p className="mt-2 text-xs opacity-90">
                                            {decision === 'not_evaluated'
                                                ? 'No evaluation has been run yet.'
                                                : `Evaluated at ${new Date(result!.evaluatedAt).toLocaleTimeString()}`}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
