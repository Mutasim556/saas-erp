import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, router } from '@inertiajs/react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { ServerPagination, PaginationMeta } from '@/components/ServerPagination';
import { CustomerCollectionForm, CustomerCollectionFormData } from '../CustomerCollections/CustomerCollectionForm';
import { CollectionReceiptPreview, ReceiptData } from '../CustomerCollections/CollectionReceiptPreview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Banknote, CheckCircle2, Download, Eye, Printer } from 'lucide-react';

interface CustomerCollectionModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customerId: number | null;
    customerName?: string;
    onCollectionPosted?: () => void;
}

const formatBDT = (val: string | number | undefined | null) =>
    `BDT ${Number(val ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function CustomerCollectionModal({
    open,
    onOpenChange,
    customerId,
    customerName,
    onCollectionPosted,
}: CustomerCollectionModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [meta, setMeta] = useState<any>(null);
    const [postedReceipt, setPostedReceipt] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'new' | 'history' | 'obligations'>('new');

    // Previous collections tab state
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyData, setHistoryData] = useState<any>(null);
    const [historyPage, setHistoryPage] = useState(1);
    const [historyPerPage, setHistoryPerPage] = useState(10);
    const [historyStatus, setHistoryStatus] = useState('all');
    const [historyStartDate, setHistoryStartDate] = useState('');
    const [historyEndDate, setHistoryEndDate] = useState('');
    const [activeHistoryId, setActiveHistoryId] = useState<number | null>(null);

    // Inline receipt preview state (preserves unsaved form)
    const [previewReceipt, setPreviewReceipt] = useState<ReceiptData | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    const abortRef = useRef<AbortController | null>(null);

    const { data, setData, post, transform, processing, errors, isDirty, reset, clearErrors } = useForm<CustomerCollectionFormData>({
        customer_id: '',
        shop_id: '',
        collection_type: 'due_collection',
        collection_date: new Date().toISOString().slice(0, 10),
        applied_advance_amount: '0',
        notes: '',
        tenders: [{ payment_method_id: '', financial_account_id: '', amount: '', reference: '' }],
        allocations: [],
    });

    const fetchCollectionData = useCallback(async () => {
        if (!open || !customerId) return;
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);
        setError(null);
        setPostedReceipt(null);
        setPreviewReceipt(null);
        setActiveTab('new');
        try {
            const res = await fetch(`/grocery/customers/ledger/${customerId}/modal-collection`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            setMeta(json);
            reset();
            clearErrors();
            setData((prev) => ({
                ...prev,
                customer_id: String(customerId),
                shop_id: json.shops?.[0]?.id ? String(json.shops[0].id) : '',
                collection_date: new Date().toISOString().slice(0, 10),
            }));
        } catch (err: any) {
            if (err.name !== 'AbortError') {
                setError(err.message || 'Unable to load collection workspace.');
            }
        } finally {
            setLoading(false);
        }
    }, [open, customerId, reset, clearErrors, setData]);

    const fetchCustomerHistory = useCallback(async () => {
        if (!open || !customerId) return;
        setHistoryLoading(true);
        try {
            const params = new URLSearchParams({
                per_page: String(historyPerPage),
                page: String(historyPage),
                status: historyStatus,
            });
            if (historyStartDate) params.set('start_date', historyStartDate);
            if (historyEndDate) params.set('end_date', historyEndDate);
            const res = await fetch(`/grocery/customer-collections/customer/${customerId}/history?${params.toString()}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const json = await res.json();
                setHistoryData(json.collections);
            }
        } finally {
            setHistoryLoading(false);
        }
    }, [open, customerId, historyPerPage, historyPage, historyStatus, historyStartDate, historyEndDate]);

    useEffect(() => {
        if (open && customerId) {
            setMeta(null);
            setHistoryData(null);
            fetchCollectionData();
        }
        return () => abortRef.current?.abort();
    }, [open, customerId, fetchCollectionData]);

    useEffect(() => {
        if (open && customerId && activeTab === 'history') {
            fetchCustomerHistory();
        }
    }, [open, customerId, activeTab, fetchCustomerHistory]);

    const openInlineReceipt = async (collectionId: number) => {
        setActiveHistoryId(collectionId);
        setPreviewLoading(true);
        try {
            const res = await fetch(`/grocery/customer-collections/${collectionId}/receipt`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const json = await res.json();
                setPreviewReceipt(json.receipt);
            }
        } finally {
            setPreviewLoading(false);
        }
    };

    const submitCollection = (shouldPost: boolean) => {
        transform((formData) => ({
            ...formData,
            stay_in_modal: true,
            post_now: shouldPost,
        }));
        post('/grocery/customer-collections', {
            preserveScroll: true,
            preserveState: true,
            onSuccess: async () => {
                setPostedReceipt({
                    code: meta?.nextCode,
                    customerName: meta?.customer?.name || customerName,
                    date: data.collection_date,
                    amount: data.tenders.reduce((sum, t) => sum + Number(t.amount || 0), 0),
                    status: shouldPost ? 'Posted' : 'Draft',
                });
                router.reload({
                    only: ['allCustomersSummary', 'allTransactions', 'ledger'],
                    preserveScroll: true,
                    preserveState: true,
                });
                onCollectionPosted?.();

                try {
                    const res = await fetch(`/grocery/customer-collections/customer/${customerId}/history?per_page=1`, {
                        headers: { Accept: 'application/json' },
                    });
                    if (res.ok) {
                        const json = await res.json();
                        const latest = json.collections?.data?.[0];
                        if (latest?.id) {
                            await openInlineReceipt(latest.id);
                        }
                    }
                } catch {
                    // Fallback to basic postedReceipt view if fetch fails
                }
            },
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submitCollection(false);
    };

    const overdueTotal = (meta?.obligations || [])
        .filter((o: any) => o.is_overdue)
        .reduce((sum: number, o: any) => sum + Number(o.remaining_amount || 0), 0);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Collect Due — ${meta?.customer?.name || customerName || 'Customer'}`}
            subtitle={meta?.nextCode ? `${meta.customer?.customer_code || ''} • Draft ${meta.nextCode}` : 'Customer Due Collection'}
            icon={<Banknote className="h-5 w-5" />}
            isLoading={loading && !meta}
            error={error}
            onRetry={fetchCollectionData}
            isDirty={isDirty && !postedReceipt}
            isSubmitting={processing}
            footer={
                previewReceipt ? (
                    <div className="flex w-full justify-between">
                        <Button type="button" variant="outline" onClick={() => setPreviewReceipt(null)}>
                            Back to History
                        </Button>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Close
                        </Button>
                    </div>
                ) : postedReceipt ? (
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => window.print()}>
                            <Printer className="mr-1.5 h-4 w-4" />
                            Print Receipt
                        </Button>
                        <Button type="button" onClick={() => onOpenChange(false)}>
                            Close
                        </Button>
                    </div>
                ) : (
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={processing}>
                            Cancel
                        </Button>
                        {activeTab === 'new' && (
                            <>
                                <Button type="button" variant="outline" onClick={() => submitCollection(false)} disabled={processing}>
                                    {processing ? 'Saving...' : 'Save Draft'}
                                </Button>
                                <Button type="button" onClick={() => submitCollection(true)} disabled={processing}>
                                    {processing ? 'Posting...' : 'Review & Post'}
                                </Button>
                            </>
                        )}
                    </div>
                )
            }
        >
            {previewReceipt ? (
                <CollectionReceiptPreview
                    receipt={previewReceipt}
                    onBack={() => setPreviewReceipt(null)}
                    backLabel="Back to History"
                />
            ) : postedReceipt ? (
                <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
                    <CheckCircle2 className="h-12 w-12 text-emerald-600" />
                    <div>
                        <h3 className="text-lg font-semibold">
                            {postedReceipt.status === 'Posted' ? 'Collection Posted' : 'Collection Draft Saved'}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            {postedReceipt.code} for {postedReceipt.customerName} on {postedReceipt.date}
                        </p>
                        <p className="mt-2 font-mono text-xl font-bold">{formatBDT(postedReceipt.amount)}</p>
                    </div>
                </div>
            ) : (
                meta && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="rounded-lg border bg-card p-3">
                                <p className="text-xs text-muted-foreground">Gross Outstanding</p>
                                <p className="mt-0.5 font-mono text-sm font-bold text-rose-600">{formatBDT(meta.customer?.gross_receivables)}</p>
                            </div>
                            <div className="rounded-lg border bg-card p-3">
                                <p className="text-xs text-muted-foreground">Overdue Dues</p>
                                <p className="mt-0.5 font-mono text-sm font-bold text-amber-600">{formatBDT(overdueTotal)}</p>
                            </div>
                            <div className="rounded-lg border bg-card p-3">
                                <p className="text-xs text-muted-foreground">Available Advance</p>
                                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-600">{formatBDT(meta.customer?.available_advances)}</p>
                            </div>
                            <div className="rounded-lg border bg-card p-3">
                                <p className="text-xs text-muted-foreground">Net Position</p>
                                <p className="mt-0.5 font-mono text-sm font-bold">{formatBDT(meta.customer?.net_position)}</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 border-b pb-2">
                            <Button type="button" size="sm" variant={activeTab === 'new' ? 'default' : 'ghost'} onClick={() => setActiveTab('new')}>
                                1. New Collection
                            </Button>
                            <Button type="button" size="sm" variant={activeTab === 'history' ? 'default' : 'ghost'} onClick={() => setActiveTab('history')}>
                                2. Previous Collections
                            </Button>
                            <Button type="button" size="sm" variant={activeTab === 'obligations' ? 'default' : 'ghost'} onClick={() => setActiveTab('obligations')}>
                                3. Outstanding Obligations ({(meta.obligations || []).length})
                            </Button>
                        </div>

                        {/* Keep New Collection mounted via hidden class so unsaved form state never resets */}
                        <div className={activeTab === 'new' ? 'block' : 'hidden'}>
                            <CustomerCollectionForm
                                mode="dialog"
                                formId="modal-collection-form"
                                lockCustomer
                                onSubmit={handleSubmit}
                                data={data}
                                setData={setData}
                                errors={errors}
                                processing={processing}
                                referenceNumber={meta.nextCode || 'CDC-NEW'}
                                customers={meta.customer ? [{ id: meta.customer.id, customer_code: meta.customer.customer_code, name: meta.customer.name }] : []}
                                shops={meta.shops || []}
                                paymentMethods={meta.paymentMethods || []}
                                financialAccounts={meta.financialAccounts || []}
                                obligations={(meta.obligations || []).map((o: any) => ({
                                    id: o.id,
                                    customer_id: Number(customerId),
                                    reference_number: o.source_reference,
                                    remaining_amount: o.remaining_amount,
                                    due_date: o.due_date,
                                }))}
                                advances={(meta.advances || []).map((a: any) => ({
                                    id: a.id,
                                    customer_id: Number(customerId),
                                    remaining_amount: a.remaining_amount,
                                }))}
                                cancelHref="#"
                                submitLabel="Save Draft"
                            />
                        </div>

                        {activeTab === 'history' && (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Input type="date" value={historyStartDate} onChange={(e) => { setHistoryStartDate(e.target.value); setHistoryPage(1); }} className="h-8 w-36 text-xs" />
                                    <Input type="date" value={historyEndDate} onChange={(e) => { setHistoryEndDate(e.target.value); setHistoryPage(1); }} className="h-8 w-36 text-xs" />
                                    <Select value={historyStatus} onValueChange={(v) => { setHistoryStatus(v); setHistoryPage(1); }}>
                                        <SelectTrigger className="h-8 w-36 text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Statuses</SelectItem>
                                            <SelectItem value="posted">Posted</SelectItem>
                                            <SelectItem value="draft">Draft</SelectItem>
                                            <SelectItem value="reversed">Reversed</SelectItem>
                                            <SelectItem value="cancelled">Cancelled</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="overflow-x-auto rounded-lg border">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Reference</th>
                                                <th className="px-3 py-2 text-left">Date</th>
                                                <th className="px-3 py-2 text-right">Received</th>
                                                <th className="px-3 py-2 text-right">Allocated</th>
                                                <th className="px-3 py-2 text-right">Prev Due</th>
                                                <th className="px-3 py-2 text-right">Rem Due</th>
                                                <th className="px-3 py-2 text-left">Status</th>
                                                <th className="px-3 py-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {historyLoading && !historyData ? (
                                                <tr><td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">Loading collection history...</td></tr>
                                            ) : (historyData?.data || []).length === 0 ? (
                                                <tr><td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">No previous collections found.</td></tr>
                                            ) : (
                                                (historyData?.data || []).map((c: any) => {
                                                    const isRowActive = activeHistoryId === c.id;
                                                    return (
                                                        <tr
                                                            key={c.id}
                                                            className={`transition-colors duration-150 ${
                                                                isRowActive ? 'border-l-4 border-l-primary bg-primary/10' : 'border-l-4 border-l-transparent hover:bg-muted/30'
                                                            }`}
                                                        >
                                                            <td className="px-3 py-2 font-mono text-xs">{c.reference_number}</td>
                                                            <td className="px-3 py-2">{c.collection_date}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{formatBDT(c.total_tender_amount)}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{formatBDT(c.allocated_due_amount)}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{c.previous_gross_receivables !== null ? formatBDT(c.previous_gross_receivables) : '—'}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{c.remaining_gross_receivables !== null ? formatBDT(c.remaining_gross_receivables) : '—'}</td>
                                                            <td className="px-3 py-2"><Badge variant="outline">{c.status}</Badge></td>
                                                            <td className="px-3 py-2 text-right">
                                                                <div className="flex justify-end gap-1">
                                                                    <Button type="button" size="icon" variant="ghost" title="Preview Receipt" disabled={previewLoading} onClick={() => openInlineReceipt(c.id)}>
                                                                        <Eye className="h-4 w-4" />
                                                                    </Button>
                                                                    <Button type="button" size="icon" variant="ghost" title="Download PDF" onClick={() => window.open(`/grocery/customer-collections/${c.id}/pdf`, '_blank')}>
                                                                        <Download className="h-4 w-4" />
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                    {historyData && (
                                        <ServerPagination
                                            meta={historyData as PaginationMeta}
                                            onPageChange={setHistoryPage}
                                            onPerPageChange={(n) => { setHistoryPerPage(n); setHistoryPage(1); }}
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
                                            <th className="px-3 py-2 text-left">Due Date</th>
                                            <th className="px-3 py-2 text-right">Original</th>
                                            <th className="px-3 py-2 text-right">Settled</th>
                                            <th className="px-3 py-2 text-right">Remaining</th>
                                            <th className="px-3 py-2 text-left">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(meta.obligations || []).map((o: any) => (
                                            <tr key={o.id}>
                                                <td className="px-3 py-2 font-mono text-xs">{o.source_reference}</td>
                                                <td className="px-3 py-2">{o.due_date || '—'}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(o.original_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBDT(o.settled_amount)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-semibold">{formatBDT(o.remaining_amount)}</td>
                                                <td className="px-3 py-2">
                                                    <Badge variant={o.is_overdue ? 'destructive' : 'secondary'}>
                                                        {o.is_overdue ? 'Overdue' : 'Open'}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )
            )}
        </FinancialWorkspaceDialog>
    );
}
