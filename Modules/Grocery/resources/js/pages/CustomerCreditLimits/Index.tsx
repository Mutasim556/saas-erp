import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Calculator,
    CheckCircle2,
    CreditCard,
    Download,
    Edit,
    History,
    Lock,
    Plus,
    RotateCcw,
    Save,
    Search,
    Settings,
    ShieldAlert,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    customers: { data: any[]; total: number };
    allCustomers: { id: number; customer_code: string; name: string }[];
    stats: { authorized: number; pending: number; suspended: number; total_customers: number };
    groups: { id: number; name: string }[];
    businessSettings: any;
    recentHistory: any[];
    filters: { search: string; authorization_status: string; customer_group_id: string };
    canManage: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Credit Limits', href: '/grocery/customer-credit-limits' },
];

export default function CustomerCreditLimitsIndex({
    customers,
    allCustomers = [],
    stats,
    groups = [],
    businessSettings,
    recentHistory = [],
    filters,
    canManage,
}: Props) {
    const [tab, setTab] = useState<'directory' | 'settings' | 'check' | 'history'>('directory');
    const [search, setSearch] = useState(filters.search);
    const [authStatus, setAuthStatus] = useState(filters.authorization_status);
    const [groupId, setGroupId] = useState(filters.customer_group_id);
    const [historyFilter, setHistoryFilter] = useState('all');
    const [historySearch, setHistorySearch] = useState('');

    const [checkCustomerId, setCheckCustomerId] = useState(allCustomers[0]?.id ? String(allCustomers[0].id) : '');
    const [saleAmount, setSaleAmount] = useState('5000');
    const [paidAmount, setPaidAmount] = useState('0');
    const [checkResult, setCheckResult] = useState<any>(null);

    const settingsForm = useForm({
        default_credit_limit: businessSettings?.default_credit_limit != null ? String(businessSettings.default_credit_limit) : '',
        default_credit_period_days: String(businessSettings?.default_credit_period_days ?? 15),
        default_warning_threshold_percent: String(businessSettings?.default_warning_threshold_percent ?? 80),
        default_overdue_policy: businessSettings?.default_overdue_policy ?? 'block',
        default_grace_period_days: String(businessSettings?.default_grace_period_days ?? 0),
    });

    const applyFilters = () => {
        router.get(
            '/grocery/customer-credit-limits',
            {
                search: search || undefined,
                authorization_status: authStatus !== 'all' ? authStatus : undefined,
                customer_group_id: groupId !== 'all' ? groupId : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setAuthStatus('all');
        setGroupId('all');
        router.get('/grocery/customer-credit-limits', {}, { preserveState: true, replace: true });
    };

    const runCreditCheck = async () => {
        if (!checkCustomerId) return;
        const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/customer-credit-limits/credit-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
            body: JSON.stringify({
                customer_id: Number(checkCustomerId),
                proposed_sale_amount: Number(saleAmount || 0),
                immediate_payment: Number(paidAmount || 0),
            }),
        });
        setCheckResult(await res.json());
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Credit Limits" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Credit Limits & Policies"
                    description="Authorize credit limits, monitor utilization against actual receivables, and manage suspensions."
                    icon={CreditCard}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{stats.total_customers} Customers</Badge>}
                    actions={
                        <>
                            {canManage && allCustomers[0] && (
                                <Button size="sm" variant="outline" asChild>
                                    <Link href={`/grocery/customer-credit-limits/${allCustomers[0].id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" /> Configure Credit Policy
                                    </Link>
                                </Button>
                            )}
                            {canManage && (
                                <Button variant="outline" size="sm" asChild>
                                    <a href="/grocery/customer-credit-limits/export">
                                        <Download className="mr-2 h-4 w-4" /> Export CSV
                                    </a>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Authorized" value={stats.authorized} subtitle="Approved credit" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Pending Review" value={stats.pending} subtitle="Requests" icon={AlertTriangle} color="amber" />
                    <StatCard title="Suspended" value={stats.suspended} subtitle="Blocked" icon={ShieldAlert} color="rose" />
                    <StatCard title="Total Directory" value={stats.total_customers} subtitle="Non-walk-in" icon={Users} color="indigo" />
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    <Button size="sm" variant={tab === 'directory' ? 'default' : 'ghost'} onClick={() => setTab('directory')}>
                        All Customers ({customers.total})
                    </Button>
                    <Button size="sm" variant={tab === 'check' ? 'default' : 'ghost'} onClick={() => setTab('check')}>
                        <Calculator className="mr-1.5 h-3.5 w-3.5" /> Credit Check
                    </Button>
                    <Button size="sm" variant={tab === 'settings' ? 'default' : 'ghost'} onClick={() => setTab('settings')}>
                        <Settings className="mr-1.5 h-3.5 w-3.5" /> Business Defaults
                    </Button>
                    <Button size="sm" variant={tab === 'history' ? 'default' : 'ghost'} onClick={() => setTab('history')}>
                        <History className="mr-1.5 h-3.5 w-3.5" /> Policy History ({recentHistory.length})
                    </Button>
                </div>

                {tab === 'directory' && (
                    <>
                        <ErpFilterBar>
                            <div className="grid flex-1 gap-3 sm:grid-cols-3 lg:max-w-3xl">
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search customer name or code..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                        className="pl-9"
                                    />
                                </div>
                                <Select value={groupId} onValueChange={setGroupId}>
                                    <SelectTrigger><SelectValue placeholder="All Groups" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Groups</SelectItem>
                                        {groups.map((g) => (
                                            <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={authStatus} onValueChange={setAuthStatus}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        <SelectItem value="approved">Approved</SelectItem>
                                        <SelectItem value="requested">Requested</SelectItem>
                                        <SelectItem value="pending_approval">Pending Approval</SelectItem>
                                        <SelectItem value="suspended">Suspended</SelectItem>
                                        <SelectItem value="not_requested">Not Requested</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={applyFilters}>Filter</Button>
                                <Button size="sm" variant="ghost" onClick={resetFilters}>
                                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                                </Button>
                            </div>
                        </ErpFilterBar>

                        {customers.data.length === 0 ? (
                            <EmptyState
                                icon={CreditCard}
                                title={stats.total_customers === 0 ? 'No eligible customers yet' : 'No customers match filters'}
                                description={
                                    stats.total_customers === 0
                                        ? 'Register a customer first to configure credit limits and policies.'
                                        : 'Clear your active filters to view all customers.'
                                }
                                action={
                                    stats.total_customers === 0 && canManage ? (
                                        <Button asChild>
                                            <Link href="/grocery/customers/create">
                                                <Plus className="mr-2 h-4 w-4" /> New Customer
                                            </Link>
                                        </Button>
                                    ) : (
                                        <Button variant="outline" onClick={resetFilters}>
                                            <RotateCcw className="mr-2 h-4 w-4" /> Clear Filters
                                        </Button>
                                    )
                                }
                            />
                        ) : (
                            <ErpSectionCard title="Customer Credit Profiles" description={`${customers.total} customers`}>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b text-xs text-muted-foreground uppercase">
                                                <th className="py-3 pr-4">Customer</th>
                                                <th className="py-3 pr-4">Authorization</th>
                                                <th className="py-3 pr-4">Limit</th>
                                                <th className="py-3 pr-4">Exposure</th>
                                                <th className="py-3 pr-4">Utilization</th>
                                                <th className="py-3 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {customers.data.map((c) => (
                                                <tr key={c.id} className="hover:bg-muted/30">
                                                    <td className="py-3 pr-4">
                                                        <div className="font-medium">{c.name}</div>
                                                        <div className="font-mono text-xs text-muted-foreground">
                                                            {c.customer_code} {c.group_name ? `· ${c.group_name}` : ''}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 pr-4">
                                                        <Badge variant={c.authorization_status === 'approved' ? 'default' : c.authorization_status === 'suspended' ? 'destructive' : 'secondary'} className="capitalize">
                                                            {c.authorization_status.replaceAll('_', ' ')}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-3 pr-4 font-mono">
                                                        {c.credit_limit ? `BDT ${Number(c.credit_limit).toLocaleString()}` : '—'}
                                                    </td>
                                                    <td className="py-3 pr-4 font-mono">
                                                        {c.is_initialized ? `BDT ${Number(c.current_exposure).toLocaleString()}` : <span className="text-xs text-muted-foreground">Uninitialized</span>}
                                                    </td>
                                                    <td className="py-3 pr-4">
                                                        <div className="flex items-center gap-2">
                                                            <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                                                                <div
                                                                    className={`h-full ${c.utilization_percent >= 100 ? 'bg-rose-600' : c.utilization_percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                                                    style={{ width: `${Math.min(100, c.utilization_percent)}%` }}
                                                                />
                                                            </div>
                                                            <span className="font-mono text-xs">{c.utilization_percent}%</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 text-right">
                                                        {canManage ? (
                                                            <Button variant="ghost" size="sm" asChild>
                                                                <Link href={`/grocery/customer-credit-limits/${c.id}/edit`}>
                                                                    <Edit className="mr-1 h-4 w-4" />
                                                                    {c.policy_source === 'none' ? 'Configure' : 'Policy'}
                                                                </Link>
                                                            </Button>
                                                        ) : (
                                                            <Lock className="ml-auto h-4 w-4 text-muted-foreground" />
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </ErpSectionCard>
                        )}
                    </>
                )}

                {tab === 'check' && (
                    <ErpSectionCard title="Read-Only Credit Check Tool" description="Advisory simulation without posting" icon={Calculator}>
                        <div className="grid gap-3 sm:grid-cols-4">
                            <Select value={checkCustomerId} onValueChange={setCheckCustomerId}>
                                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                                <SelectContent>
                                    {allCustomers.map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>{c.customer_code} — {c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Input type="number" placeholder="Sale Amount" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)} />
                            <Input type="number" placeholder="Immediate Payment" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
                            <Button type="button" onClick={runCreditCheck} disabled={!checkCustomerId}>Validate Credit</Button>
                        </div>
                        {checkResult && (
                            <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-sm">
                                <div>
                                    Result: <Badge variant={checkResult.approved ? 'default' : 'destructive'}>{checkResult.approved ? 'APPROVED' : 'REJECTED'}</Badge>
                                    {checkResult.effective_due_date && <span className="ml-2 text-xs">Due: {checkResult.effective_due_date}</span>}
                                </div>
                                {checkResult.rejection_reasons?.length > 0 && (
                                    <ul className="mt-2 list-disc pl-5 text-xs text-destructive">
                                        {checkResult.rejection_reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
                                    </ul>
                                )}
                            </div>
                        )}
                    </ErpSectionCard>
                )}

                {tab === 'settings' && (
                    <ErpSectionCard title="Business Default Credit Settings" description="Fallback numerical settings when individual/group policies are unset." icon={Settings}>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                settingsForm.post('/grocery/customer-credit-limits/business-settings');
                            }}
                            className="grid gap-4 sm:grid-cols-3"
                        >
                            <div className="space-y-2">
                                <Label>Default Credit Limit (BDT)</Label>
                                <Input type="number" min="0" step="0.01" value={settingsForm.data.default_credit_limit} onChange={(e) => settingsForm.setData('default_credit_limit', e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label>Default Period (Days)</Label>
                                <Input type="number" min="0" value={settingsForm.data.default_credit_period_days} onChange={(e) => settingsForm.setData('default_credit_period_days', e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label>Warning Threshold (%)</Label>
                                <Input type="number" min="1" max="100" value={settingsForm.data.default_warning_threshold_percent} onChange={(e) => settingsForm.setData('default_warning_threshold_percent', e.target.value)} />
                            </div>
                            <div className="sm:col-span-3">
                                <Button type="submit" size="sm" disabled={settingsForm.processing}>
                                    <Save className="mr-2 h-4 w-4" /> Save Defaults
                                </Button>
                            </div>
                        </form>
                    </ErpSectionCard>
                )}

                {tab === 'history' && (
                    <ErpSectionCard title="Immutable Credit Policy History" description="Audit trail of approvals, limit/period changes, suspensions, and reinstatements" icon={History}>
                        <div className="mb-4 flex flex-wrap gap-3">
                            <Input
                                placeholder="Search customer or reason..."
                                value={historySearch}
                                onChange={(e) => setHistorySearch(e.target.value)}
                                className="max-w-xs"
                            />
                            <Select value={historyFilter} onValueChange={setHistoryFilter}>
                                <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Events</SelectItem>
                                    <SelectItem value="policy_created">Policy Created</SelectItem>
                                    <SelectItem value="policy_updated">Policy Updated</SelectItem>
                                    <SelectItem value="suspended">Suspended</SelectItem>
                                    <SelectItem value="reinstated">Reinstated</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2 text-xs">
                            {recentHistory.length === 0 ? (
                                <p className="text-muted-foreground">No credit policy changes recorded yet.</p>
                            ) : (
                                recentHistory
                                    .filter((h) => (historyFilter === 'all' || h.action === historyFilter))
                                    .filter((h) => !historySearch || `${h.customer?.name ?? ''} ${h.reason ?? ''}`.toLowerCase().includes(historySearch.toLowerCase()))
                                    .map((h) => (
                                        <div key={h.id} className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-medium">{h.customer?.name || 'Business Setting'}</span>
                                                    {h.customer?.customer_code && (
                                                        <span className="font-mono text-muted-foreground">{h.customer.customer_code}</span>
                                                    )}
                                                    <Badge variant="outline" className="capitalize">{h.action.replaceAll('_', ' ')}</Badge>
                                                </div>
                                                <div className="text-muted-foreground">
                                                    {h.reason || 'No reason recorded'} · By {h.actor?.name || 'System'}
                                                </div>
                                            </div>
                                            <div className="text-right font-mono text-muted-foreground">
                                                <div>{h.new_values?.credit_limit ? `Limit: BDT ${Number(h.new_values.credit_limit).toLocaleString()}` : ''}</div>
                                                <div>{h.created_at}</div>
                                            </div>
                                        </div>
                                    ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
