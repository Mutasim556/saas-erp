import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Printer, RefreshCw } from 'lucide-react';

interface CustomerStatementModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customerId: number | null;
    customerName?: string;
}

const formatBDT = (val: string | number | undefined) => {
    const num = Number(val ?? 0);
    return `BDT ${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export function CustomerStatementModal({ open, onOpenChange, customerId, customerName }: CustomerStatementModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [statement, setStatement] = useState<any>(null);
    const [statementType, setStatementType] = useState('account_statement');
    const [language, setLanguage] = useState('en');
    const [datePreset, setDatePreset] = useState('all_time');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const abortRef = useRef<AbortController | null>(null);

    const applyPreset = (preset: string) => {
        setDatePreset(preset);
        const now = new Date();
        const fmt = (d: Date) => d.toISOString().slice(0, 10);
        if (preset === 'all_time') {
            setStartDate('');
            setEndDate('');
        } else if (preset === 'today') {
            setStartDate(fmt(now));
            setEndDate(fmt(now));
        } else if (preset === 'this_month') {
            setStartDate(fmt(new Date(now.getFullYear(), now.getMonth(), 1)));
            setEndDate(fmt(now));
        } else if (preset === 'last_month') {
            setStartDate(fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
            setEndDate(fmt(new Date(now.getFullYear(), now.getMonth(), 0)));
        } else if (preset === 'last_30_days') {
            const d = new Date(now);
            d.setDate(d.getDate() - 30);
            setStartDate(fmt(d));
            setEndDate(fmt(now));
        }
    };

    const fetchStatement = useCallback(async () => {
        if (!open || !customerId) return;
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                statement_type: statementType,
                start_date: startDate,
                end_date: endDate,
                language,
            });
            const res = await fetch(`/grocery/customers/ledger/${customerId}/modal-statement?${params.toString()}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            setStatement(json.statement);
        } catch (err: any) {
            if (err.name !== 'AbortError') {
                setError(err.message || 'Unable to generate customer statement.');
            }
        } finally {
            setLoading(false);
        }
    }, [open, customerId, statementType, startDate, endDate, language]);

    useEffect(() => {
        if (open && customerId) {
            setStatement(null);
            fetchStatement();
        }
        return () => abortRef.current?.abort();
    }, [open, customerId, fetchStatement]);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Customer Statement — ${customerName || 'Customer'}`}
            subtitle="Generate preview, print A4, or export statement"
            icon={<FileText className="h-5 w-5" />}
            isLoading={loading && !statement}
            error={error}
            onRetry={fetchStatement}
            headerActions={
                <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="mr-1.5 h-3.5 w-3.5" />
                    Print A4
                </Button>
            }
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-5">
                    <div>
                        <Label className="text-xs">Statement Type</Label>
                        <Select value={statementType} onValueChange={setStatementType}>
                            <SelectTrigger className="mt-1 h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="account_statement">Account Statement</SelectItem>
                                <SelectItem value="outstanding_dues">Outstanding Dues</SelectItem>
                                <SelectItem value="due_aging">Due Aging</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">From Date</Label>
                        <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-8 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">To Date</Label>
                        <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-8 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Language</Label>
                        <Select value={language} onValueChange={setLanguage}>
                            <SelectTrigger className="mt-1 h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="en">English</SelectItem>
                                <SelectItem value="bn">Bangla</SelectItem>
                                <SelectItem value="bilingual">Bilingual</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-end">
                        <Button type="button" size="sm" className="h-8 w-full" onClick={fetchStatement} disabled={loading}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Generate Preview
                        </Button>
                    </div>
                </div>

                {statement && (
                    <div className="space-y-4 rounded-lg border bg-card p-4">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div>
                                <p className="text-xs text-muted-foreground">Opening Balance</p>
                                <p className="font-mono text-sm font-semibold">{formatBDT(statement?.summary?.opening_balance)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Total Debits</p>
                                <p className="font-mono text-sm font-semibold">{formatBDT(statement?.summary?.total_debits)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Total Credits</p>
                                <p className="font-mono text-sm font-semibold">{formatBDT(statement?.summary?.total_credits)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Closing Balance</p>
                                <p className="font-mono text-sm font-bold">{formatBDT(statement?.summary?.closing_balance)}</p>
                            </div>
                        </div>

                        <div className="overflow-x-auto rounded border">
                            {(statement?.entries || []).length === 0 ? (
                                <div className="p-6 text-center text-sm text-muted-foreground">
                                    No transactions during the selected period. Your previous balance has been carried forward.
                                </div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Reference</th>
                                            <th className="px-3 py-2 text-left">Type</th>
                                            <th className="px-3 py-2 text-right">Debit</th>
                                            <th className="px-3 py-2 text-right">Credit</th>
                                            <th className="px-3 py-2 text-right">Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(statement?.entries || []).map((row: any, idx: number) => (
                                            <tr key={row.id ?? idx}>
                                                <td className="px-3 py-2">{row.effective_date}</td>
                                                <td className="px-3 py-2 font-mono text-xs">{row.reference_number}</td>
                                                <td className="px-3 py-2 capitalize">{String(row.entry_type || '').replace(/_/g, ' ')}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(row.debit_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(row.credit_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(row.running_balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </FinancialWorkspaceDialog>
    );
}
