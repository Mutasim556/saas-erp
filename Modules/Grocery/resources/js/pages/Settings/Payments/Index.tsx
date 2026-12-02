import { Head, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { CreditCard, History, Pencil, Plus, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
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
    const [tab, setTab] = useState<'methods' | 'accounts' | 'audit'>('methods');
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
        requires_reference: false,
        requires_confirmation: false,
        requires_receiving_account: true,
        default_financial_account_id: '',
        display_order: '0',
        status: 'active',
    });

    const accountForm = useForm({
        name: '',
        account_type: 'cash',
        account_number: '',
        is_default: false,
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
            shellConfig={groceryShellConfig}
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Payment Settings', href: '/grocery/settings/payments' },
            ]}
        >
            <Head title="Payment Methods & Receiving Accounts" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Payment Methods &amp; Receiving Accounts</h1>
                        <p className="text-sm text-muted-foreground">
                            Configure POS payment methods, transaction reference rules, and authorized receiving accounts for {business.name}.
                        </p>
                    </div>
                    {can.manage && (
                        <div className="flex gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => openAccountModal(null)} className="gap-1.5">
                                <Wallet className="h-4 w-4" /> New Account
                            </Button>
                            <Button type="button" size="sm" onClick={() => openMethodModal(null)} className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="h-4 w-4" /> New Payment Method
                            </Button>
                        </div>
                    )}
                </div>

                <MetricCardGrid columns={3}>
                    <MetricCard title="Payment Methods" value={methods.total} icon={CreditCard} variant="emerald" />
                    <MetricCard title="Receiving Accounts" value={accounts.total} icon={Wallet} variant="indigo" />
                    <MetricCard title="Audit Entries" value={auditLogs.length} icon={History} variant="violet" />
                </MetricCardGrid>

                <div className="flex gap-2 border-b pb-2">
                    <Button type="button" size="sm" variant={tab === 'methods' ? 'default' : 'outline'} onClick={() => setTab('methods')}>
                        Payment Methods
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'accounts' ? 'default' : 'outline'} onClick={() => setTab('accounts')}>
                        Receiving Accounts
                    </Button>
                    <Button type="button" size="sm" variant={tab === 'audit' ? 'default' : 'outline'} onClick={() => setTab('audit')}>
                        Audit History
                    </Button>
                </div>

                {tab === 'methods' && (
                    <DataTable
                        tableId="grocery-payment-methods"
                        columns={methodColumns}
                        data={methods.data}
                        getRowId={(r) => String(r.id)}
                        serverPagination={{
                            currentPage: methods.current_page,
                            lastPage: methods.last_page,
                            perPage: methods.per_page,
                            total: methods.total,
                            onPageChange: (page) => router.get('/grocery/settings/payments', { methods_page: page }, { preserveState: true }),
                            onPerPageChange: (per_page) => router.get('/grocery/settings/payments', { per_page }, { preserveState: true }),
                        }}
                    />
                )}

                {tab === 'accounts' && (
                    <DataTable
                        tableId="grocery-receiving-accounts"
                        columns={accountColumns}
                        data={accounts.data}
                        getRowId={(r) => String(r.id)}
                        serverPagination={{
                            currentPage: accounts.current_page,
                            lastPage: accounts.last_page,
                            perPage: accounts.per_page,
                            total: accounts.total,
                            onPageChange: (page) => router.get('/grocery/settings/payments', { accounts_page: page }, { preserveState: true }),
                            onPerPageChange: (per_page) => router.get('/grocery/settings/payments', { per_page }, { preserveState: true }),
                        }}
                    />
                )}

                {tab === 'audit' && (
                    <div className="rounded-xl border bg-card">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    <th className="px-3 py-2">Timestamp</th>
                                    <th className="px-3 py-2">Event</th>
                                    <th className="px-3 py-2">Actor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {auditLogs.map((l) => (
                                    <tr key={l.id}>
                                        <td className="px-3 py-2 font-mono">{new Date(l.created_at).toLocaleString()}</td>
                                        <td className="px-3 py-2 font-semibold">{l.event}</td>
                                        <td className="px-3 py-2">{l.actor?.name ?? 'System'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <FinancialWorkspaceDialog
                open={methodModalOpen}
                onOpenChange={setMethodModalOpen}
                title={editingMethod ? `Edit Payment Method — ${editingMethod.name}` : 'New Payment Method'}
                subtitle="Configure method category, reference/confirmation rules, and default receiving account."
                footer={
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setMethodModalOpen(false)}>Cancel</Button>
                        <Button type="submit" form="pm-form" disabled={methodForm.processing}>Save Method</Button>
                    </div>
                }
            >
                <form id="pm-form" onSubmit={submitMethod} className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label>Code *</Label>
                            <Input required value={methodForm.data.code} onChange={(e) => methodForm.setData('code', e.target.value)} placeholder="BKASH" />
                        </div>
                        <div className="space-y-1">
                            <Label>Category *</Label>
                            <select
                                value={methodForm.data.method_type}
                                onChange={(e) => methodForm.setData('method_type', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="cash">Cash</option>
                                <option value="mobile_banking">Mobile Banking (bKash/Nagad/Rocket)</option>
                                <option value="bank">Bank Transfer</option>
                                <option value="card">Debit / Credit Card</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label>English Name *</Label>
                            <Input required value={methodForm.data.name} onChange={(e) => methodForm.setData('name', e.target.value)} placeholder="bKash Merchant" />
                        </div>
                        <div className="space-y-1">
                            <Label>Bangla Name</Label>
                            <Input value={methodForm.data.name_bn} onChange={(e) => methodForm.setData('name_bn', e.target.value)} placeholder="বিকাশ" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label>Default Receiving Account</Label>
                            <select
                                value={methodForm.data.default_financial_account_id}
                                onChange={(e) => methodForm.setData('default_financial_account_id', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="">Select default account...</option>
                                {allAccounts.map((a) => (
                                    <option key={a.id} value={a.id}>{a.name} ({a.account_type})</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <Label>Status</Label>
                            <select
                                value={methodForm.data.status}
                                onChange={(e) => methodForm.setData('status', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-4 pt-1">
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={methodForm.data.requires_reference} onChange={(e) => methodForm.setData('requires_reference', e.target.checked)} />
                            <span>Requires Transaction Reference</span>
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={methodForm.data.requires_confirmation} onChange={(e) => methodForm.setData('requires_confirmation', e.target.checked)} />
                            <span>Requires Manual Confirmation</span>
                        </label>
                    </div>
                </form>
            </FinancialWorkspaceDialog>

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
