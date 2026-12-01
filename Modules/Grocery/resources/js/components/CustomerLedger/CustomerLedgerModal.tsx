import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { ServerPagination, PaginationMeta } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BookOpen, Download, Printer } from 'lucide-react';

interface CustomerLedgerModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customerId: number | null;
    customerName?: string;
}

const formatBDT = (val: string | number | undefined) => {
    const num = Number(val ?? 0);
    return `BDT ${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export function CustomerLedgerModal({ open, onOpenChange, customerId, customerName }: CustomerLedgerModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<any>(null);
    const [activeTab, setActiveTab] = useState('statement');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [entryType, setEntryType] = useState('all');
    const [page, setPage] = useState(1);
    const [obPage, setObPage] = useState(1);
    const [colPage, setColPage] = useState(1);
    const [advPage, setAdvPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const abortRef = useRef<AbortController | null>(null);

    const fetchLedger = useCallback(async () => {
        if (!open || !customerId) return;
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                per_page: String(perPage),
                page: String(page),
                ob_page: String(obPage),
                col_page: String(colPage),
                adv_page: String(advPage),
                entry_type: entryType,
            });
            if (startDate) params.set('start_date', startDate);
            if (endDate) params.set('end_date', endDate);

            const res = await fetch(`/grocery/customers/ledger/${customerId}/modal-ledger?${params.toString()}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            setData(json);
        } catch (err: any) {
            if (err.name !== 'AbortError') {
                setError(err.message || 'Unable to load customer ledger.');
            }
        } finally {
            setLoading(false);
        }
    }, [open, customerId, perPage, page, obPage, colPage, advPage, entryType, startDate, endDate]);

    useEffect(() => {
        if (open && customerId) {
            setData(null);
            fetchLedger();
        }
        return () => abortRef.current?.abort();
    }, [open, customerId, fetchLedger]);

    const customer = data?.customer;
    const summary = data?.ledger?.summary;
    const aging = data?.ledger?.aging;
    const entries = data?.ledger?.entries;
    const obligations = data?.obligations;
    const collections = data?.collections;
    const advances = data?.advances;

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={customer ? `${customer.name}${customer.name_bn ? ` (${customer.name_bn})` : ''}` : customerName || 'Customer Ledger'}
            subtitle={customer ? `${customer.customer_code} • ${customer.customer_group?.name || 'No Group'}` : 'Loading customer details...'}
            icon={<BookOpen className="h-5 w-5" />}
            isLoading={loading && !data}
            error={error}
            onRetry={fetchLedger}
            headerActions={
                customer && (
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(`/grocery/customers/ledger/export?customer_id=${customer.id}`, '_blank')}
                        >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            CSV
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                            <Printer className="mr-1.5 h-3.5 w-3.5" />
                            Print
                        </Button>
                    </div>
                )
            }
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            {data && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg border bg-card p-3">
                            <p className="text-xs text-muted-foreground">Gross Receivables</p>
                            <p className="mt-1 text-base font-bold text-rose-600 dark:text-rose-400">
                                {formatBDT(summary?.gross_receivables)}
                            </p>
                        </div>
                        <div className="rounded-lg border bg-card p-3">
                            <p className="text-xs text-muted-foreground">Available Advances</p>
                            <p className="mt-1 text-base font-bold text-indigo-600 dark:text-indigo-400">
                                {formatBDT(summary?.available_advances)}
                            </p>
                        </div>
                        <div className="rounded-lg border bg-card p-3">
                            <p className="text-xs text-muted-foreground">Net Balance</p>
                            <p className="mt-1 text-base font-bold">{formatBDT(summary?.closing_balance)}</p>
                        </div>
                        <div className="rounded-lg border bg-card p-3">
                            <p className="text-xs text-muted-foreground">Overdue Receivables</p>
                            <p className="mt-1 text-base font-bold text-amber-600 dark:text-amber-400">
                                {formatBDT(aging?.total_overdue)}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex flex-wrap gap-1.5 border-b pb-2">
                            {[
                                { id: 'statement', label: 'Account Statement' },
                                { id: 'obligations', label: 'Outstanding Obligations' },
                                { id: 'collections', label: 'Collection History' },
                                { id: 'advances', label: 'Advances & Credits' },
                                { id: 'aging', label: 'Due Aging' },
                            ].map((t) => (
                                <Button
                                    key={t.id}
                                    type="button"
                                    size="sm"
                                    variant={activeTab === t.id ? 'default' : 'ghost'}
                                    onClick={() => setActiveTab(t.id)}
                                >
                                    {t.label}
                                </Button>
                            ))}
                        </div>

                        {activeTab === 'statement' && (
                            <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <Input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} className="h-8 w-36 text-xs" />
                                <Input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} className="h-8 w-36 text-xs" />
                                <Select value={entryType} onValueChange={(v) => { setEntryType(v); setPage(1); }}>
                                    <SelectTrigger className="h-8 w-44 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Entry Types</SelectItem>
                                        <SelectItem value="opening_receivable">Opening Receivable</SelectItem>
                                        <SelectItem value="sale_due">Sale Due</SelectItem>
                                        <SelectItem value="collection">Collection</SelectItem>
                                        <SelectItem value="advance_receipt">Advance Receipt</SelectItem>
                                        <SelectItem value="advance_application">Advance Application</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Reference</th>
                                            <th className="px-3 py-2 text-left">Type</th>
                                            <th className="px-3 py-2 text-right">Debit</th>
                                            <th className="px-3 py-2 text-right">Credit</th>
                                            <th className="px-3 py-2 text-right">Running Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(entries?.data || []).map((row: any) => (
                                            <tr key={row.id} className="hover:bg-muted/30">
                                                <td className="px-3 py-2 whitespace-nowrap">{row.effective_date}</td>
                                                <td className="px-3 py-2 font-mono text-xs">{row.reference_number}</td>
                                                <td className="px-3 py-2 capitalize">{String(row.entry_type).replace(/_/g, ' ')}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(row.debit_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(row.credit_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(row.running_balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {entries && (
                                    <ServerPagination
                                        meta={entries as PaginationMeta}
                                        onPageChange={setPage}
                                        onPerPageChange={(n) => { setPerPage(n); setPage(1); }}
                                    />
                                )}
                            </div>
                        </div>
                        )}

                        {activeTab === 'obligations' && (
                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Reference</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Due Date</th>
                                            <th className="px-3 py-2 text-right">Original</th>
                                            <th className="px-3 py-2 text-right">Settled</th>
                                            <th className="px-3 py-2 text-right">Remaining</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(obligations?.data || []).map((o: any) => (
                                            <tr key={o.id}>
                                                <td className="px-3 py-2 font-mono text-xs">{o.source_reference}</td>
                                                <td className="px-3 py-2">{o.obligation_date}</td>
                                                <td className="px-3 py-2">{o.due_date || '—'}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(o.original_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(o.settled_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(o.remaining_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {obligations && (
                                    <ServerPagination meta={obligations as PaginationMeta} onPageChange={setObPage} />
                                )}
                            </div>
                        )}

                        {activeTab === 'collections' && (
                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Code</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Type</th>
                                            <th className="px-3 py-2 text-left">Status</th>
                                            <th className="px-3 py-2 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(collections?.data || []).map((c: any) => (
                                            <tr key={c.id}>
                                                <td className="px-3 py-2 font-mono text-xs">{c.collection_code}</td>
                                                <td className="px-3 py-2">{c.collection_date}</td>
                                                <td className="px-3 py-2 capitalize">{String(c.collection_type).replace(/_/g, ' ')}</td>
                                                <td className="px-3 py-2"><Badge variant="outline">{c.status}</Badge></td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(c.total_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {collections && (
                                    <ServerPagination meta={collections as PaginationMeta} onPageChange={setColPage} />
                                )}
                            </div>
                        )}

                        {activeTab === 'advances' && (
                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Reference</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-right">Original</th>
                                            <th className="px-3 py-2 text-right">Remaining</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(advances?.data || []).map((a: any) => (
                                            <tr key={a.id}>
                                                <td className="px-3 py-2 font-mono text-xs">{a.reference_number}</td>
                                                <td className="px-3 py-2">{a.advance_date}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(a.original_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(a.remaining_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {advances && (
                                    <ServerPagination meta={advances as PaginationMeta} onPageChange={setAdvPage} />
                                )}
                            </div>
                        )}

                        {activeTab === 'aging' && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                                {['current', '1_30', '31_60', '61_90', 'over_90'].map((bucket) => (
                                    <div key={bucket} className="rounded-lg border p-3">
                                        <p className="text-xs uppercase text-muted-foreground">{bucket.replace('_', '–')}</p>
                                        <p className="mt-1 font-mono text-sm font-bold">{formatBDT(aging?.[bucket])}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
