import axios from 'axios';
import { BookOpen, CreditCard, FileText, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface POSCustomerFinancialModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customerId: string;
    initialTab?: 'details' | 'obligations' | 'collections' | 'ledger';
}

export function POSCustomerFinancialModal({
    open,
    onOpenChange,
    customerId,
    initialTab = 'obligations',
}: POSCustomerFinancialModalProps) {
    const [tab, setTab] = useState<'details' | 'obligations' | 'collections' | 'ledger'>(initialTab);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [payload, setPayload] = useState<any>(null);

    const fetchModalData = async () => {
        if (!customerId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/pos/customers/${customerId}/financial-modal-data`);
            setPayload(res.data);
        } catch {
            setError('Failed to load customer financial records.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            setTab(initialTab);
            fetchModalData();
        }
    }, [open, customerId, initialTab]);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={payload?.customer ? `${payload.customer.name} (${payload.customer.customer_code})` : 'Customer Financial Profile'}
            subtitle="Read-only account summary, open dues, collections, and ledger — your draft cart remains intact."
            icon={<User className="h-5 w-5 text-indigo-600" />}
            isLoading={loading}
            error={error}
            onRetry={fetchModalData}
        >
            {payload && (
                <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 border-b pb-3">
                        <Button type="button" size="sm" variant={tab === 'obligations' ? 'default' : 'outline'} onClick={() => setTab('obligations')}>
                            <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                            Open Dues ({payload.obligations?.length ?? 0})
                        </Button>
                        <Button type="button" size="sm" variant={tab === 'collections' ? 'default' : 'outline'} onClick={() => setTab('collections')}>
                            <FileText className="mr-1.5 h-3.5 w-3.5" />
                            Collections ({payload.collections?.length ?? 0})
                        </Button>
                        <Button type="button" size="sm" variant={tab === 'ledger' ? 'default' : 'outline'} onClick={() => setTab('ledger')}>
                            <BookOpen className="mr-1.5 h-3.5 w-3.5" />
                            Recent Ledger
                        </Button>
                        <Button type="button" size="sm" variant={tab === 'details' ? 'default' : 'outline'} onClick={() => setTab('details')}>
                            <User className="mr-1.5 h-3.5 w-3.5" />
                            Profile
                        </Button>
                    </div>

                    {tab === 'obligations' && (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Ref #</th>
                                        <th className="px-3 py-2">Due Date</th>
                                        <th className="px-3 py-2 text-right">Original</th>
                                        <th className="px-3 py-2 text-right">Remaining</th>
                                        <th className="px-3 py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(payload.obligations ?? []).length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                                                No open receivable obligations.
                                            </td>
                                        </tr>
                                    ) : (
                                        payload.obligations.map((ob: any) => (
                                            <tr key={ob.id}>
                                                <td className="px-3 py-2 font-mono font-semibold">{ob.source_reference}</td>
                                                <td className="px-3 py-2">{ob.due_date ? String(ob.due_date).slice(0, 10) : '—'}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">৳{Number(ob.original_amount).toLocaleString()}</td>
                                                <td className="px-3 py-2 text-right font-semibold text-rose-600 tabular-nums">৳{Number(ob.remaining_amount).toLocaleString()}</td>
                                                <td className="px-3 py-2"><Badge variant="outline" className="capitalize">{ob.status.replace('_', ' ')}</Badge></td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'collections' && (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Receipt #</th>
                                        <th className="px-3 py-2">Date</th>
                                        <th className="px-3 py-2 text-right">Amount</th>
                                        <th className="px-3 py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(payload.collections ?? []).length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                                                No previous collections recorded.
                                            </td>
                                        </tr>
                                    ) : (
                                        payload.collections.map((col: any) => (
                                            <tr key={col.id}>
                                                <td className="px-3 py-2 font-mono font-semibold">{col.collection_number}</td>
                                                <td className="px-3 py-2">{String(col.collection_date).slice(0, 10)}</td>
                                                <td className="px-3 py-2 text-right font-semibold text-emerald-600 tabular-nums">৳{Number(col.total_received_amount).toLocaleString()}</td>
                                                <td className="px-3 py-2"><Badge variant="secondary" className="capitalize">{col.status}</Badge></td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'ledger' && (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Date</th>
                                        <th className="px-3 py-2">Ref</th>
                                        <th className="px-3 py-2">Description</th>
                                        <th className="px-3 py-2 text-right">Receivable Δ</th>
                                        <th className="px-3 py-2 text-right">Running Bal</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(payload.ledger_entries ?? []).length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                                                No ledger entries yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        payload.ledger_entries.map((e: any) => (
                                            <tr key={e.id}>
                                                <td className="px-3 py-2">{String(e.effective_date).slice(0, 10)}</td>
                                                <td className="px-3 py-2 font-mono">{e.reference_number}</td>
                                                <td className="px-3 py-2">{e.description}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">৳{Number(e.receivable_delta).toLocaleString()}</td>
                                                <td className="px-3 py-2 text-right font-semibold tabular-nums">৳{Number(e.running_receivable_balance).toLocaleString()}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'details' && (
                        <div className="grid gap-3 rounded-xl border p-4 text-xs sm:grid-cols-2">
                            <div><span className="text-muted-foreground">Name:</span> <span className="font-semibold">{payload.customer.name}</span></div>
                            <div><span className="text-muted-foreground">Bangla:</span> <span>{payload.customer.name_bn || '—'}</span></div>
                            <div><span className="text-muted-foreground">Phone:</span> <span className="font-mono">{payload.customer.primary_phone || '—'}</span></div>
                            <div><span className="text-muted-foreground">Group:</span> <span>{payload.customer.group_name || 'None'}</span></div>
                            <div><span className="text-muted-foreground">Pricing:</span> <Badge variant="outline" className="capitalize">{payload.customer.pricing_preference}</Badge></div>
                            <div><span className="text-muted-foreground">Address:</span> <span>{payload.customer.address_line || '—'}</span></div>
                        </div>
                    )}
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
