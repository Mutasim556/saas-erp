import { Head, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CheckCircle2, ChevronRight, CreditCard, History, Landmark, Pencil, Plus, RefreshCw, Smartphone, Wallet, WalletCards } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { groceryShellConfig } from '../../../config/navigation';

interface Props {
    business: { id: number; name: string };
    methods: { data: any[]; current_page: number; last_page: number; per_page: number; total: number };
    accounts: { data: any[]; current_page: number; last_page: number; per_page: number; total: number };
    allAccounts: any[];
    shops: any[];
    auditLogs: any[];
    can: { manage: boolean };
}

export default function PaymentSettingsIndex({ business, methods, accounts, allAccounts, auditLogs, can }: Props) {
    const { t } = useLocalization();
    const [tab, setTab] = useState<'overview' | 'methods' | 'accounts' | 'mappings' | 'policies' | 'audit'>('overview');
    const activeMethodsCount = useMemo(() => methods.data.filter((m) => m.status === 'active').length, [methods.data]);
    const readyMethodsCount = useMemo(
        () => methods.data.filter((m) => m.status === 'active' && (!m.requires_receiving_account || m.default_financial_account_id || allAccounts.length > 0)).length,
        [methods.data, allAccounts.length],
    );
    const issuesCount = useMemo(
        () => methods.data.filter((m) => m.status === 'active' && m.requires_receiving_account && !m.default_financial_account_id && allAccounts.length === 0).length,
        [methods.data, allAccounts.length],
    );
    const [methodModalOpen, setMethodModalOpen] = useState(false);
    const [editingMethod, setEditingMethod] = useState<any | null>(null);
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState<any | null>(null);

    const methodForm = useForm({
        code: '',
        name: '',
        name_bn: '',
        method_type: 'cash',
        color: 'emerald',
        requires_reference: false as boolean,
        requires_confirmation: false as boolean,
        requires_receiving_account: true as boolean,
        default_financial_account_id: '',
        display_order: '0',
        status: 'active',
    });

    const accountForm = useForm({
        name: '',
        account_type: 'cash',
        account_number: '',
        is_default: false as boolean,
        status: 'active',
    });

    const openMethodModal = (method: any | null = null) => {
        setEditingMethod(method);
        methodForm.setData({
            code: method?.code ?? '',
            name: method?.name ?? '',
            name_bn: method?.name_bn ?? '',
            method_type: method?.method_type ?? 'cash',
            color: method?.color ?? 'emerald',
            requires_reference: Boolean(method?.requires_reference),
            requires_confirmation: Boolean(method?.requires_confirmation),
            requires_receiving_account: method ? Boolean(method.requires_receiving_account) : true,
            default_financial_account_id: method?.default_financial_account_id ? String(method.default_financial_account_id) : '',
            display_order: String(method?.display_order ?? 0),
            status: method?.status ?? 'active',
        });
        setMethodModalOpen(true);
    };

    const openAccountModal = (acc: any | null = null) => {
        setEditingAccount(acc);
        accountForm.setData({
            name: acc?.name ?? '',
            account_type: acc?.account_type ?? 'cash',
            account_number: acc?.account_number ?? '',
            is_default: Boolean(acc?.is_default),
            status: acc?.status ?? 'active',
        });
        setAccountModalOpen(true);
    };

    const submitMethod = (e: React.FormEvent) => {
        e.preventDefault();
        const url = editingMethod
            ? `/grocery/settings/payments/methods/${editingMethod.id}`
            : '/grocery/settings/payments/methods';
        methodForm.post(url, {
            onSuccess: () => setMethodModalOpen(false),
        });
    };

    const submitAccount = (e: React.FormEvent) => {
        e.preventDefault();
        const url = editingAccount
            ? `/grocery/settings/payments/accounts/${editingAccount.id}`
            : '/grocery/settings/payments/accounts';
        accountForm.post(url, {
            onSuccess: () => setAccountModalOpen(false),
        });
    };

    const methodColumns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'name',
                header: 'Method',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold">{row.original.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                            {row.original.code} {row.original.name_bn ? `· ${row.original.name_bn}` : ''}
                        </div>
                    </div>
                ),
            },
            {
                id: 'type',
                header: 'Category',
                cell: ({ row }) => <Badge variant="outline" className="capitalize">{String(row.original.method_type).replace('_', ' ')}</Badge>,
            },
            {
                id: 'account',
                header: 'Default Account',
                cell: ({ row }) => <span className="text-xs">{row.original.default_account?.name ?? '—'}</span>,
            },
            {
                id: 'rules',
                header: 'Rules',
                cell: ({ row }) => (
                    <div className="flex flex-wrap gap-1 text-[10px]">
                        {row.original.requires_reference && <Badge variant="secondary">Ref Required</Badge>}
                        {row.original.requires_confirmation && <Badge variant="secondary">Confirm Required</Badge>}
                    </div>
                ),
            },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge variant={row.original.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                        {row.original.status}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Action</div>,
                cell: ({ row }) =>
                    can.manage ? (
                        <div className="text-right">
                            <Button type="button" size="sm" variant="ghost" onClick={() => openMethodModal(row.original)}>
                                <Pencil className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ) : null,
            },
        ],
        [can.manage],
    );

    const accountColumns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'name',
                header: 'Account Name',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold">{row.original.name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{row.original.account_number || 'No number'}</div>
                    </div>
                ),
            },
            {
                id: 'type',
                header: 'Type',
                cell: ({ row }) => <Badge variant="outline" className="capitalize">{String(row.original.account_type).replace('_', ' ')}</Badge>,
            },
            {
                id: 'balance',
                header: () => <div className="text-right">Current Balance</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono font-semibold tabular-nums">
                        ৳{Number(row.original.current_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                ),
            },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge variant={row.original.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                        {row.original.status}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Action</div>,
                cell: ({ row }) =>
                    can.manage ? (
                        <div className="text-right">
                            <Button type="button" size="sm" variant="ghost" onClick={() => openAccountModal(row.original)}>
                                <Pencil className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ) : null,
            },
        ],
        [can.manage],
    );

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Payment Settings', href: '/grocery/settings/payments' },
            ]}
        >
            <Head title={t('payments.title')} />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">{t('payments.title')}</h1>
                        <p className="text-sm text-muted-foreground">
                            {t('payments.subtitle')}
                        </p>
                    </div>
                    {can.manage && (
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => router.reload()} className="gap-1.5">
                                <RefreshCw className="h-4 w-4" /> Refresh
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => openAccountModal(null)} className="gap-1.5">
                                <Wallet className="h-4 w-4" /> {t('payments.new_account')}
                            </Button>
                            <Button type="button" size="sm" onClick={() => openMethodModal(null)} className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="h-4 w-4" /> {t('payments.new_method')}
                            </Button>
                        </div>
                    )}
                </div>

                <MetricCardGrid columns={3}>
                    <MetricCard title="Total Payment Methods" value={methods.total} icon={CreditCard} variant="indigo" />
                    <MetricCard title="Active Payment Methods" value={activeMethodsCount} icon={CheckCircle2} variant="emerald" />
                    <MetricCard title="Receiving Accounts" value={accounts.total} icon={Wallet} variant="blue" />
                    <MetricCard title="Ready-to-Use Methods" value={readyMethodsCount} icon={CheckCircle2} variant="teal" />
                    <MetricCard title="Configuration Issues" value={issuesCount} icon={AlertTriangle} variant="amber" />
                    <MetricCard title="Configuration Changes" value={auditLogs.length} icon={History} variant="violet" />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    <Button type="button" size="sm" variant={tab === 'overview' ? 'default' : 'outline'} onClick={() => setTab('overview')}>
                        Overview
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'methods' ? 'default' : 'outline'} onClick={() => setTab('methods')}>
                        {t('payments.methods')}
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'accounts' ? 'default' : 'outline'} onClick={() => setTab('accounts')}>
                        {t('payments.accounts')}
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'mappings' ? 'default' : 'outline'} onClick={() => setTab('mappings')}>
                        Account Mappings
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'policies' ? 'default' : 'outline'} onClick={() => setTab('policies')}>
                        Payment Policies
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'audit' ? 'default' : 'outline'} onClick={() => setTab('audit')}>
                        {t('payments.audit_history')}
                    </Button>
                </div>

                {tab === 'overview' && (
                    <div className="space-y-4">
                        <h2 className="text-base font-semibold">Configured Payment Methods</h2>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {methods.data.map((m) => {
                                const isReady = m.status === 'active' && (!m.requires_receiving_account || m.default_financial_account_id || allAccounts.length > 0);
                                const Icon = m.method_type === 'bank' ? Landmark : m.method_type === 'mfs' ? Smartphone : m.method_type === 'card' ? CreditCard : WalletCards;
                                return (
                                    <div key={m.id} className="flex flex-col justify-between gap-4 rounded-[14px] border bg-card p-5 shadow-xs transition hover:border-primary">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <span className={`text-xs font-medium ${m.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                                                {m.status === 'active' ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                        <div>
                                            <div className="text-base font-semibold">{m.name}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {m.code}{m.name_bn ? ` · ${m.name_bn}` : ''}
                                            </div>
                                        </div>
                                        <div className="space-y-1 border-t pt-3">
                                            <div className="text-xs text-muted-foreground">Receiving Account</div>
                                            <div className="text-sm font-medium">
                                                {m.default_account?.name ?? (allAccounts.length > 0 ? 'Manual selection' : 'No eligible account')}
                                            </div>
                                            <div className="flex items-center gap-1.5 text-xs">
                                                {m.status !== 'active' ? (
                                                    <span className="text-muted-foreground">Inactive</span>
                                                ) : isReady ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                                        <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                                        <AlertTriangle className="h-3.5 w-3.5" /> Needs configuration
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => openMethodModal(m)}
                                            className="flex items-center justify-between border-t pt-3 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                                        >
                                            <span>Configure Method</span>
                                            <ChevronRight className="h-4 w-4" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'mappings' && (
                    <div className="rounded-[14px] border bg-card p-6 text-sm text-muted-foreground">
                        Account mappings are configured per payment method. Use <button type="button" className="font-medium text-primary underline" onClick={() => setTab('overview')}>Overview</button> or <button type="button" className="font-medium text-primary underline" onClick={() => setTab('methods')}>Payment Methods</button> to assign default receiving accounts.
                    </div>
                )}

                {tab === 'policies' && (
                    <div className="rounded-[14px] border bg-card p-6 text-sm text-muted-foreground">
                        Transaction reference and manual confirmation policies are enforced per payment method and validated on POS checkout, due collection, and supplier payments.
                    </div>
                )}

                {tab === 'methods' && (
                    <DataTable
                        tableId="grocery-payment-methods"
                        columns={methodColumns}
                        data={methods.data}
                        getRowId={(r) => String(r.id)}
                        manualPagination
                        paginationMeta={methods}
                        onPageChange={(page) => router.get('/grocery/settings/payments', { methods_page: page }, { preserveState: true })}
                        onPerPageChange={(per_page) => router.get('/grocery/settings/payments', { per_page }, { preserveState: true })}
                    />
                )}

                {tab === 'accounts' && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-700 text-white">
                                <Wallet className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-semibold">Receiving Accounts</h2>
                                <p className="text-xs text-muted-foreground">Actual financial accounts linked to payment methods</p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {accounts.data.map((a) => {
                                const linkedMethods = methods.data
                                    .filter((m) => String(m.default_financial_account_id) === String(a.id))
                                    .map((m) => m.name)
                                    .join(', ');
                                return (
                                    <div key={a.id} className="rounded-[14px] border bg-card p-5 shadow-xs">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-400">
                                                    <Wallet className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <div className="text-sm font-semibold">{a.name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {a.account_number ? `${a.account_number} · ` : ''}
                                                        <span className="capitalize">{a.account_type}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <span className={`text-xs font-medium ${a.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                                                {a.status === 'active' ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                        <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                                            <span className="text-muted-foreground">Linked Payment Method</span>
                                            <span className="font-medium">{linkedMethods || 'Manual selection'}</span>
                                        </div>
                                        {can.manage && (
                                            <div className="mt-3 flex justify-end border-t pt-3">
                                                <button
                                                    type="button"
                                                    onClick={() => openAccountModal(a)}
                                                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                                                >
                                                    <span>Edit Account</span>
                                                    <ChevronRight className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'audit' && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                                <History className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-semibold">Payment Configuration History</h2>
                                <p className="text-xs text-muted-foreground">Track actual changes made by authorized users</p>
                            </div>
                        </div>

                        {auditLogs.length === 0 ? (
                            <div className="rounded-[14px] border bg-card p-10 text-center text-sm text-muted-foreground">
                                No payment configuration changes recorded yet.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {auditLogs.map((l) => (
                                    <div key={l.id} className="rounded-[14px] border bg-card p-4 shadow-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <div className="text-sm font-semibold">{l.event}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {l.actor?.name ?? 'System'} · {new Date(l.created_at).toLocaleString()}
                                                </div>
                                            </div>
                                        </div>
                                        {(l.old_values || l.new_values) && (
                                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
                                                    <div className="text-[11px] font-medium opacity-75">Previous Value</div>
                                                    <div className="mt-1 font-mono">{l.old_values ? JSON.stringify(l.old_values) : 'Not recorded'}</div>
                                                </div>
                                                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                                                    <div className="text-[11px] font-medium opacity-75">New Value</div>
                                                    <div className="mt-1 font-mono">{l.new_values ? JSON.stringify(l.new_values) : 'Not recorded'}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {methodModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-0 sm:p-4">
                    <div className="flex h-full w-full flex-col overflow-hidden bg-card shadow-2xl sm:h-auto sm:max-h-[90dvh] sm:max-w-[960px] sm:rounded-2xl">
                        {/* Emerald Header */}
                        <div
                            className="flex shrink-0 items-center justify-between px-6 py-5 text-white"
                            style={{ background: 'linear-gradient(135deg, #064E3B 0%, #047857 100%)' }}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                                    <WalletCards className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold">
                                        {editingMethod ? `Edit Payment Method — ${editingMethod.name}` : 'New Payment Method'}
                                    </h2>
                                    <p className="text-xs text-emerald-100">Configure payment identity, accounts and rules.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMethodModalOpen(false)}
                                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Scrolling Body */}
                        <form id="pm-form" onSubmit={submitMethod} className="flex-1 overflow-y-auto p-6">
                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.75fr_1fr]">
                                <div className="space-y-5">
                                    {!editingMethod && (
                                        <div className="space-y-2.5">
                                            <div className="text-xs font-semibold">Choose a Payment Template</div>
                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                                {[
                                                    { code: 'CASH', name: 'Cash', name_bn: 'নগদ', type: 'cash', ref: false, conf: false },
                                                    { code: 'BANK', name: 'Bank Transfer', name_bn: 'ব্যাংক ট্রান্সফার', type: 'bank', ref: true, conf: true },
                                                    { code: 'BKASH', name: 'bKash Merchant', name_bn: 'বিকাশ', type: 'mobile_banking', ref: true, conf: true },
                                                    { code: 'NAGAD', name: 'Nagad', name_bn: 'নগদ মোবাইল ব্যাংকিং', type: 'mobile_banking', ref: true, conf: true },
                                                    { code: 'ROCKET', name: 'Rocket', name_bn: 'রকেট', type: 'mobile_banking', ref: true, conf: true },
                                                    { code: 'CARD', name: 'Card Payment', name_bn: 'কার্ড পরিশোধ', type: 'card', ref: true, conf: true },
                                                ].map((tpl) => (
                                                    <button
                                                        key={tpl.code}
                                                        type="button"
                                                        onClick={() =>
                                                            methodForm.setData({
                                                                ...methodForm.data,
                                                                code: tpl.code,
                                                                name: tpl.name,
                                                                name_bn: tpl.name_bn,
                                                                method_type: tpl.type,
                                                                requires_reference: tpl.ref,
                                                                requires_confirmation: tpl.conf,
                                                            })
                                                        }
                                                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center text-xs font-medium transition hover:border-primary ${
                                                            methodForm.data.code === tpl.code ? 'border-primary bg-primary/5' : 'border-border'
                                                        }`}
                                                    >
                                                        <span>{tpl.name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-3 rounded-xl border p-4">
                                        <div className="text-xs font-semibold">Payment Identity</div>
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="space-y-1">
                                                <Label className="text-xs">Method Code *</Label>
                                                <Input
                                                    required
                                                    value={methodForm.data.code}
                                                    onChange={(e) => methodForm.setData('code', e.target.value)}
                                                    placeholder="Enter code"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Category *</Label>
                                                <select
                                                    value={methodForm.data.method_type}
                                                    onChange={(e) => methodForm.setData('method_type', e.target.value)}
                                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                                                >
                                                    <option value="cash">Cash</option>
                                                    <option value="mobile_banking">Mobile Banking</option>
                                                    <option value="bank">Bank Transfer</option>
                                                    <option value="card">Card</option>
                                                    <option value="other">Other</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">English Name *</Label>
                                            <Input
                                                required
                                                value={methodForm.data.name}
                                                onChange={(e) => methodForm.setData('name', e.target.value)}
                                                placeholder="Enter payment method name"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Bangla Name</Label>
                                            <Input
                                                value={methodForm.data.name_bn}
                                                onChange={(e) => methodForm.setData('name_bn', e.target.value)}
                                                placeholder="বাংলা নাম লিখুন"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-3 rounded-xl border p-4">
                                        <div className="text-xs font-semibold">Financial Account Mapping</div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Default Receiving Account</Label>
                                            <select
                                                value={methodForm.data.default_financial_account_id}
                                                onChange={(e) => methodForm.setData('default_financial_account_id', e.target.value)}
                                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                                            >
                                                <option value="">Select receiving account...</option>
                                                {allAccounts.map((a) => (
                                                    <option key={a.id} value={a.id}>
                                                        {a.name} ({a.account_type})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="space-y-3 rounded-xl border p-4 text-xs">
                                        <div className="font-semibold">Transaction Verification</div>
                                        <label className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={methodForm.data.requires_reference}
                                                onChange={(e) => methodForm.setData('requires_reference', e.target.checked)}
                                            />
                                            <span>Require transaction reference</span>
                                        </label>
                                        <label className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={methodForm.data.requires_confirmation}
                                                onChange={(e) => methodForm.setData('requires_confirmation', e.target.checked)}
                                            />
                                            <span>Require manual confirmation</span>
                                        </label>
                                        <label className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={methodForm.data.status === 'active'}
                                                onChange={(e) => methodForm.setData('status', e.target.checked ? 'active' : 'inactive')}
                                            />
                                            <span>Activate payment method</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Live Configuration Summary */}
                                <div className="h-fit overflow-hidden rounded-xl border bg-card">
                                    <div
                                        className="px-4 py-3 text-xs font-semibold text-white"
                                        style={{ background: 'linear-gradient(135deg, #3730A3 0%, #6366F1 100%)' }}
                                    >
                                        Live Configuration Summary
                                    </div>
                                    <div className="space-y-3 p-4 text-xs">
                                        <div>
                                            <div className="text-sm font-semibold">{methodForm.data.name || 'Unnamed Payment Method'}</div>
                                            <div className="text-muted-foreground">{methodForm.data.code || 'Code not entered'}</div>
                                        </div>
                                        <div className="space-y-2 border-t pt-3">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Category</span>
                                                <span className="font-medium capitalize">{methodForm.data.method_type.replace('_', ' ')}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Receiving Account</span>
                                                <span className="font-medium">
                                                    {allAccounts.find((a) => String(a.id) === String(methodForm.data.default_financial_account_id))?.name ?? 'Manual / Unassigned'}
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Reference</span>
                                                <span className="font-medium">{methodForm.data.requires_reference ? 'Required' : 'Optional'}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Confirmation</span>
                                                <span className="font-medium">{methodForm.data.requires_confirmation ? 'Manual' : 'Automatic'}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Availability</span>
                                                <span className="font-medium capitalize">{methodForm.data.status}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </form>

                        {/* Sticky Footer */}
                        <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-card px-6 py-4">
                            <Button type="button" variant="outline" onClick={() => setMethodModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" form="pm-form" disabled={methodForm.processing}>
                                Save Method
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            <FinancialWorkspaceDialog
                open={accountModalOpen}
                onOpenChange={setAccountModalOpen}
                title={editingAccount ? `Edit Receiving Account — ${editingAccount.name}` : 'New Receiving Account'}
                subtitle="Configure cash drawer, merchant wallet, or bank settlement account."
                footer={
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setAccountModalOpen(false)}>Cancel</Button>
                        <Button type="submit" form="fa-form" disabled={accountForm.processing}>Save Account</Button>
                    </div>
                }
            >
                <form id="fa-form" onSubmit={submitAccount} className="space-y-3 text-xs">
                    <div className="space-y-1">
                        <Label>Account Name *</Label>
                        <Input required value={accountForm.data.name} onChange={(e) => accountForm.setData('name', e.target.value)} placeholder="Main Cash Drawer" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label>Account Type *</Label>
                            <select
                                value={accountForm.data.account_type}
                                onChange={(e) => accountForm.setData('account_type', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="cash">Cash</option>
                                <option value="mobile_wallet">Mobile Wallet</option>
                                <option value="bank">Bank</option>
                                <option value="card_settlement">Card Settlement</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <Label>Account / Wallet Number</Label>
                            <Input value={accountForm.data.account_number} onChange={(e) => accountForm.setData('account_number', e.target.value)} placeholder="017XXXXXXXX" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label>Status</Label>
                            <select
                                value={accountForm.data.status}
                                onChange={(e) => accountForm.setData('status', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                        <label className="flex items-center gap-2 pt-5">
                            <input type="checkbox" checked={accountForm.data.is_default} onChange={(e) => accountForm.setData('is_default', e.target.checked)} />
                            <span>Default Receiving Account</span>
                        </label>
                    </div>
                </form>
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
