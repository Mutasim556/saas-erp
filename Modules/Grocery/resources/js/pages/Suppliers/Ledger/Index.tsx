import { Head, router } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Printer, RotateCcw, Scale, Wallet } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';

interface Props {
    suppliers: Array<{ id: number; name: string; supplier_code: string }>;
    selectedSupplierId: number | null;
    filters?: { from_date?: string; to_date?: string; transaction_type?: string; search?: string };
    statement: {
        brought_forward_balance: string;
        period_payable_increases: string;
        period_payable_decreases: string;
        closing_balance: string;
        available_advance: string;
        transactions: Array<{
            effective_date: string;
            reference: string;
            transaction_type: string;
            description: string;
            payable_increase: string;
            payment_or_credit: string;
            running_balance: string;
        }>;
    } | null;
}

export default function SupplierLedgerIndex({ suppliers, selectedSupplierId, filters = {}, statement }: Props) {
    const [fromDate, setFromDate] = useState(filters.from_date || '');
    const [toDate, setToDate] = useState(filters.to_date || '');
    const [txType, setTxType] = useState(filters.transaction_type || '');

    const applyFilters = (supId = selectedSupplierId, f = fromDate, t = toDate, type = txType) => {
        router.get('/grocery/suppliers/ledger', { supplier_id: supId, from_date: f, to_date: t, transaction_type: type }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Suppliers', href: '/grocery/suppliers' }, { title: 'Supplier Ledger', href: '/grocery/suppliers/ledger' }]}>
            <Head title="Supplier Ledger" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Supplier Ledger"
                    description="Chronological statement of opening balances, posted purchases, payments, and running payables."
                    icon={BookOpen}
                    accent="indigo"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            সরবরাহকারী খতিয়ান
                        </Badge>
                    }
                    actions={
                        <>
                            <select
                                className="h-9 rounded-md border bg-background px-3 text-sm"
                                value={selectedSupplierId ?? ''}
                                onChange={(e) => applyFilters(Number(e.target.value))}
                            >
                                {suppliers.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.supplier_code} — {s.name}
                                    </option>
                                ))}
                            </select>
                            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                                <Printer className="mr-1.5 h-4 w-4" /> Print
                            </Button>
                        </>
                    }
                />

                {statement && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard
                            title="Brought Forward"
                            value={`৳ ${Number(statement.brought_forward_balance).toFixed(2)}`}
                            subtitle="Opening period balance"
                            icon={Scale}
                            color="blue"
                        />
                        <StatCard
                            title="Payable Increases"
                            value={`৳ ${Number(statement.period_payable_increases).toFixed(2)}`}
                            subtitle="Invoices & adjustments"
                            icon={ArrowUpRight}
                            color="amber"
                        />
                        <StatCard
                            title="Payments & Credits"
                            value={`৳ ${Number(statement.period_payable_decreases).toFixed(2)}`}
                            subtitle="Settled / returned"
                            icon={ArrowDownLeft}
                            color="emerald"
                        />
                        <StatCard
                            title="Closing Balance"
                            value={`৳ ${Number(statement.closing_balance).toFixed(2)}`}
                            subtitle={`Advance: ৳ ${Number(statement.available_advance || 0).toFixed(2)}`}
                            icon={Wallet}
                            color="indigo"
                        />
                    </div>
                )}

                <ErpFilterBar>
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <Input type="date" className="w-auto" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                        <Input type="date" className="w-auto" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                        <select className="h-9 rounded-md border bg-background px-3 text-sm" value={txType} onChange={(e) => setTxType(e.target.value)}>
                            <option value="">All Types</option>
                            <option value="purchase">Purchase</option>
                            <option value="payment">Payment</option>
                            <option value="advance_payment">Advance</option>
                            <option value="payment_reversal">Reversal</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" onClick={() => applyFilters()}>
                            Apply
                        </Button>
                        {(fromDate || toDate || txType) && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={() => {
                                    setFromDate('');
                                    setToDate('');
                                    setTxType('');
                                    applyFilters(selectedSupplierId, '', '', '');
                                }}
                                title="Reset filters"
                            >
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </ErpFilterBar>

                <ErpSectionCard
                    title="Statement Transactions"
                    description="Authoritative running payable balance"
                    icon={BookOpen}
                    accent="indigo"
                    contentClassName="p-0"
                >
                    {!statement || statement.transactions.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={BookOpen}
                                title="No ledger transactions found"
                                description="Posted purchases and supplier payments will appear here chronologically."
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Date</th>
                                        <th className="px-4 py-3 font-medium">Reference</th>
                                        <th className="px-4 py-3 font-medium">Description</th>
                                        <th className="px-4 py-3 text-right font-medium">Payable (+)</th>
                                        <th className="px-4 py-3 text-right font-medium">Payment (-)</th>
                                        <th className="px-4 py-3 text-right font-medium">Running Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {statement.transactions.map((t, i) => (
                                        <tr key={`${t.reference}-${i}`} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 text-muted-foreground">{t.effective_date}</td>
                                            <td className="px-4 py-3 font-mono text-xs font-semibold">{t.reference}</td>
                                            <td className="px-4 py-3">{t.description}</td>
                                            <td className="px-4 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                                                ৳ {Number(t.payable_increase).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                                                ৳ {Number(t.payment_or_credit).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                                ৳ {Number(t.running_balance).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
