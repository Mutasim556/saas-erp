import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    BookOpen,
    Clock,
    Download,
    FileText,
    Printer,
    RotateCcw,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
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
    businessName: string;
    customers: any[];
    businessSummary: {
        gross_receivables: string;
        available_advances: string;
        overdue_receivables: string;
        customers_with_dues: number;
        uninitialized_accounts: number;
    };
    statement: any;
    filters: { customer_id: string; statement_type: string; start_date: string; end_date: string; entry_type: string };
    canExport: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customers', href: '/grocery/customers' },
    { title: 'Customer Statements', href: '/grocery/customers/statements' },
];

export default function CustomerStatementsIndex({ businessName, customers, businessSummary, statement, filters, canExport }: Props) {
    const [customerId, setCustomerId] = useState(filters.customer_id);
    const [statementType, setStatementType] = useState(filters.statement_type);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const [entryType, setEntryType] = useState(filters.entry_type);
    const [tab, setTab] = useState<'preview' | 'dues' | 'aging' | 'advances'>('preview');

    const generate = (overrideCustomerId?: string) => {
        router.get(
            '/grocery/customers/statements',
            {
                customer_id: overrideCustomerId ?? customerId,
                statement_type: statementType,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                entry_type: entryType !== 'all' ? entryType : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setStartDate('');
        setEndDate('');
        setEntryType('all');
        setStatementType('account_statement');
        router.get('/grocery/customers/statements', { customer_id: customerId }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Statements" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Statements & Financial Reports"
                    description="Generate printable A4 statements, outstanding due reports, aging summaries, and XLSX/CSV exports."
                    icon={FileText}
                    accent="emerald"
                    actions={
                        statement ? (
                            <>
                                <Button variant="outline" size="sm" onClick={() => window.print()}>
                                    <Printer className="mr-2 h-4 w-4" /> Print A4
                                </Button>
                                {canExport && (
                                    <>
                                        <Button variant="outline" size="sm" asChild>
                                            <a href={`/grocery/customers/statements/export?customer_id=${statement.customer.id}&format=csv`}>
                                                <Download className="mr-2 h-4 w-4" /> CSV
                                            </a>
                                        </Button>
                                        <Button variant="outline" size="sm" asChild>
                                            <a href={`/grocery/customers/statements/export?customer_id=${statement.customer.id}&format=xlsx`}>
                                                <Download className="mr-2 h-4 w-4" /> XLSX
                                            </a>
                                        </Button>
                                    </>
                                )}
                            </>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <StatCard title="Gross Receivables" value={`BDT ${Number(businessSummary.gross_receivables).toLocaleString()}`} subtitle="Business-wide" icon={ArrowUpRight} color="rose" />
                    <StatCard title="Available Advances" value={`BDT ${Number(businessSummary.available_advances).toLocaleString()}`} subtitle="Customer credits" icon={ArrowDownLeft} color="emerald" />
                    <StatCard title="Overdue Dues" value={`BDT ${Number(businessSummary.overdue_receivables).toLocaleString()}`} subtitle="Past due" icon={AlertTriangle} color="amber" />
                    <StatCard title="Customers w/ Dues" value={businessSummary.customers_with_dues} subtitle="Active receivables" icon={Users} color="indigo" />
                    <StatCard title="Uninitialized" value={businessSummary.uninitialized_accounts} subtitle="Unknown history" icon={Clock} color="blue" />
                </div>

                <div className="grid gap-6 lg:grid-cols-12 print:hidden">
                    <div className="lg:col-span-8">
                        <ErpSectionCard title="Statement Configuration" description="Select customer, statement type, and date boundaries">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Customer</Label>
                                    <Select
                                        value={customerId}
                                        onValueChange={(v) => {
                                            setCustomerId(v);
                                            generate(v);
                                        }}
                                    >
                                        <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                                        <SelectContent>
                                            {customers.map((c) => (
                                                <SelectItem key={c.id} value={String(c.id)}>
                                                    {c.customer_code} — {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Statement Type</Label>
                                    <Select value={statementType} onValueChange={setStatementType}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="account_statement">Complete Account Statement</SelectItem>
                                            <SelectItem value="outstanding_receivables">Outstanding Receivables</SelectItem>
                                            <SelectItem value="advance_statement">Advance Statement</SelectItem>
                                            <SelectItem value="due_aging">Due Aging Statement</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>From Date</Label>
                                    <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label>To Date</Label>
                                    <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                                </div>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button size="sm" onClick={() => generate()}>Generate Preview</Button>
                                <Button size="sm" variant="ghost" onClick={resetFilters}>
                                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear Filters
                                </Button>
                                {statement && (
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/customers/ledger?customer_id=${statement.customer.id}`}>
                                            <BookOpen className="mr-1.5 h-3.5 w-3.5" /> View Ledger
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        </ErpSectionCard>
                    </div>

                    <div className="lg:col-span-4">
                        <ErpSectionCard title="Customer Summary" description="Authoritative account position">
                            {!statement ? (
                                <p className="text-sm text-muted-foreground">Select a customer to preview summary.</p>
                            ) : (
                                <dl className="space-y-2.5 text-sm">
                                    <div className="flex justify-between"><dt className="text-muted-foreground">Customer</dt><dd className="font-medium">{statement.customer.name}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted-foreground">Status</dt><dd><Badge variant="outline">{statement.is_initialized ? 'Initialized' : 'Uninitialized'}</Badge></dd></div>
                                    <div className="flex justify-between"><dt className="text-muted-foreground">Gross Receivables</dt><dd className="font-mono text-rose-600">BDT {Number(statement.summary.gross_receivables).toLocaleString()}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted-foreground">Available Advances</dt><dd className="font-mono text-emerald-600">BDT {Number(statement.summary.available_advances).toLocaleString()}</dd></div>
                                    <div className="flex justify-between border-t pt-2"><dt className="font-medium">Closing Net</dt><dd className="font-mono font-semibold">BDT {Number(statement.summary.closing_balance).toLocaleString()}</dd></div>
                                </dl>
                            )}
                        </ErpSectionCard>
                    </div>
                </div>

                {!statement ? (
                    <EmptyState icon={FileText} title="No statement generated" description="Select a registered customer to generate a statement." />
                ) : (
                    <>
                        <div className="flex flex-wrap gap-2 border-b pb-2 print:hidden">
                            <Button size="sm" variant={tab === 'preview' ? 'default' : 'ghost'} onClick={() => setTab('preview')}>Statement Preview</Button>
                            <Button size="sm" variant={tab === 'dues' ? 'default' : 'ghost'} onClick={() => setTab('dues')}>Outstanding Dues ({statement.obligations.length})</Button>
                            <Button size="sm" variant={tab === 'aging' ? 'default' : 'ghost'} onClick={() => setTab('aging')}>Due Aging</Button>
                            <Button size="sm" variant={tab === 'advances' ? 'default' : 'ghost'} onClick={() => setTab('advances')}>Advances ({statement.advances.length})</Button>
                        </div>

                        {tab === 'preview' && (
                            <ErpSectionCard title={`${businessName} — Customer Statement`} description={`${statement.customer.customer_code} · ${statement.customer.name}`}>
                                <div className="mb-4 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                                    <span>Period: {statement.start_date || 'Inception'} to {statement.end_date}</span>
                                    <span>Generated: {statement.generated_at}</span>
                                </div>
                                {statement.entries.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No transactions in the selected period.</p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead>
                                                <tr className="border-b text-xs text-muted-foreground uppercase">
                                                    <th className="py-2 pr-4">Date</th>
                                                    <th className="py-2 pr-4">Reference</th>
                                                    <th className="py-2 pr-4">Type</th>
                                                    <th className="py-2 pr-4 text-right">Debit</th>
                                                    <th className="py-2 pr-4 text-right">Credit</th>
                                                    <th className="py-2 text-right">Running Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {statement.entries.map((e: any) => (
                                                    <tr key={e.id}>
                                                        <td className="py-2 pr-4 text-xs">{e.effective_date}</td>
                                                        <td className="py-2 pr-4 font-mono text-xs">{e.reference_number}</td>
                                                        <td className="py-2 pr-4 capitalize">{e.entry_type.replaceAll('_', ' ')}</td>
                                                        <td className="py-2 pr-4 text-right font-mono">{Number(e.debit_amount) > 0 ? Number(e.debit_amount).toLocaleString() : '—'}</td>
                                                        <td className="py-2 pr-4 text-right font-mono">{Number(e.credit_amount) > 0 ? Number(e.credit_amount).toLocaleString() : '—'}</td>
                                                        <td className="py-2 text-right font-mono font-medium">BDT {Number(e.running_balance).toLocaleString()}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </ErpSectionCard>
                        )}

                        {tab === 'dues' && (
                            <ErpSectionCard title="Outstanding Receivables">
                                <div className="space-y-2 text-sm">
                                    {statement.obligations.length === 0 ? (
                                        <p className="text-muted-foreground">No outstanding receivables.</p>
                                    ) : (
                                        statement.obligations.map((ob: any) => (
                                            <div key={ob.id} className="flex justify-between rounded border p-3">
                                                <span className="font-mono">{ob.reference_number}</span>
                                                <span className="font-mono font-semibold text-rose-600">BDT {Number(ob.remaining_amount).toLocaleString()}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </ErpSectionCard>
                        )}

                        {tab === 'aging' && (
                            <ErpSectionCard title="Due Aging">
                                <div className="grid gap-3 sm:grid-cols-4">
                                    {Object.entries(statement.aging.buckets).map(([k, v]) => (
                                        <div key={k} className="rounded border p-3">
                                            <div className="text-xs text-muted-foreground capitalize">{k.replaceAll('_', ' ')}</div>
                                            <div className="font-mono font-semibold">BDT {Number(v).toLocaleString()}</div>
                                        </div>
                                    ))}
                                </div>
                            </ErpSectionCard>
                        )}

                        {tab === 'advances' && (
                            <ErpSectionCard title="Available Advances">
                                <div className="space-y-2 text-sm">
                                    {statement.advances.length === 0 ? (
                                        <p className="text-muted-foreground">No available advances.</p>
                                    ) : (
                                        statement.advances.map((adv: any) => (
                                            <div key={adv.id} className="flex justify-between rounded border p-3">
                                                <span className="font-mono">{adv.reference_number}</span>
                                                <span className="font-mono font-semibold text-emerald-600">BDT {Number(adv.remaining_amount).toLocaleString()}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </ErpSectionCard>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
