import axios from 'axios';
import {
    AlertTriangle,
    ArrowRightLeft,
    Banknote,
    BookOpen,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Coins,
    CreditCard,
    Landmark,
    Plus,
    Receipt,
    Settings,
    ShieldAlert,
    ShieldCheck,
    Smartphone,
    Trash2,
    UserCheck,
    Wallet,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { POSCustomerFinancialModal } from './POSCustomerFinancialModal';
import { formatBdt, type PosCartItem, type PosCustomer, type PosCustomerSummary } from './PosTypes';

export interface PosPaymentMethodConfig {
    id: number;
    code: string;
    name: string;
    name_bn?: string | null;
    method_type: string;
    color?: string | null;
    requires_reference: boolean;
    requires_clearance: boolean;
    requires_confirmation: boolean;
    requires_receiving_account: boolean;
    default_financial_account_id?: number | null;
}

export interface PosReceivingAccountConfig {
    id: number;
    shop_id?: number | null;
    account_type: string;
    name: string;
    account_number?: string | null;
    is_default?: boolean;
}

export interface TenderRow {
    tender_key: string;
    payment_method_id: number;
    financial_account_id: number;
    tendered_amount: string;
    external_reference: string;
    is_confirmed: boolean;
}

export interface PosInvoiceBreakdownProps {
    grossSubtotal: number;
    productDiscountTotal: number;
    invoiceDiscountAmount: number;
    discountedSubtotal: number;
    includedTaxTotal: number;
    additionalTaxTotal: number;
    totalTax: number;
    finalPayableTotal: number;
    cartLines?: PosCartItem[];
}

interface PosPaymentModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    payableTotal: number;
    invoiceBreakdown?: PosInvoiceBreakdownProps;
    customerSummary: PosCustomerSummary | null;
    customers?: PosCustomer[];
    onCustomerChange?: (nextCustomerId: string) => void;
    canConfigurePayments?: boolean;
    denominationPresets?: number[];
    paymentMethods: PosPaymentMethodConfig[];
    receivingAccounts: PosReceivingAccountConfig[];
    buildCheckoutPayload: (
        idempotencyKey: string,
        tenders: TenderRow[],
        paymentNotes: string,
        settlement: Record<string, any>,
    ) => Record<string, any>;
    onCheckoutSuccess: (result: any) => void;
}

const DEFAULT_DENOMINATIONS = [20, 50, 100, 200, 500, 1000, 2000];

function getMethodVisual(method: PosPaymentMethodConfig) {
    const code = method.code.toUpperCase();
    const type = method.method_type.toLowerCase();
    if (type === 'cash') {
        return {
            icon: Banknote,
            cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300',
        };
    }
    if (code.includes('BKASH')) {
        return {
            icon: Smartphone,
            cls: 'border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300',
        };
    }
    if (code.includes('NAGAD')) {
        return {
            icon: Smartphone,
            cls: 'border-orange-500/40 bg-orange-500/10 text-orange-700 hover:bg-orange-500/20 dark:text-orange-300',
        };
    }
    if (code.includes('ROCKET')) {
        return {
            icon: Smartphone,
            cls: 'border-purple-500/40 bg-purple-500/10 text-purple-700 hover:bg-purple-500/20 dark:text-purple-300',
        };
    }
    if (type === 'bank') {
        return {
            icon: Landmark,
            cls: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300',
        };
    }
    if (type === 'card') {
        return {
            icon: CreditCard,
            cls: 'border-blue-500/40 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 dark:text-blue-300',
        };
    }
    return {
        icon: Wallet,
        cls: 'border-teal-500/40 bg-teal-500/10 text-teal-700 hover:bg-teal-500/20 dark:text-teal-300',
    };
}

export function PosPaymentModal({
    open,
    onOpenChange,
    payableTotal,
    invoiceBreakdown,
    customerSummary,
    customers = [],
    onCustomerChange,
    canConfigurePayments = false,
    denominationPresets = DEFAULT_DENOMINATIONS,
    paymentMethods,
    receivingAccounts,
    buildCheckoutPayload,
    onCheckoutSuccess,
}: PosPaymentModalProps) {
    const isRegistered = Boolean(customerSummary && !customerSummary.is_walk_in);
    const prevDue = isRegistered ? Number(customerSummary?.current_exposure || 0) : 0;
    const overdueDue = isRegistered ? Number(customerSummary?.overdue_amount || 0) : 0;
    const availAdv = isRegistered ? Number(customerSummary?.available_advance || 0) : 0;
    const availCredit = isRegistered ? Number(customerSummary?.available_unused_limit || 0) : 0;
    const creditLimit = isRegistered ? Number(customerSummary?.credit_limit || 0) : 0;
    const isCreditEligible = isRegistered && customerSummary?.authorization_status === 'approved' && Boolean(customerSummary?.is_initialized);

    const [tenders, setTenders] = useState<TenderRow[]>([]);
    const [paymentNotes, setPaymentNotes] = useState('');
    const [advToInvoice, setAdvToInvoice] = useState('0');
    const [advToPrevious, setAdvToPrevious] = useState('0');
    const [payToPrevious, setPayToPrevious] = useState('0');
    const [excessResolution, setExcessResolution] = useState<'none' | 'create_advance'>('none');
    const [creditTermDays, setCreditTermDays] = useState('7');
    const [allocationMode, setAllocationMode] = useState<'oldest_first' | 'manual'>('oldest_first');
    const [obligationsPage, setObligationsPage] = useState<{ data: any[]; current_page: number; last_page: number; per_page?: number } | null>(null);
    const [obligationsPerPage, setObligationsPerPage] = useState(10);
    const [manualAllocations, setManualAllocations] = useState<Record<number, string>>({});
    const [serverPreview, setServerPreview] = useState<any>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [idempotencyKey, setIdempotencyKey] = useState('');

    // Expandable sections & nested modals
    const [advanceExpanded, setAdvanceExpanded] = useState(false);
    const [prevDueExpanded, setPrevDueExpanded] = useState(false);
    const [invoiceLinesExpanded, setInvoiceLinesExpanded] = useState(false);
    const [customerSwitchOpen, setCustomerSwitchOpen] = useState(false);
    const [customerSearch, setCustomerSearch] = useState('');
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [historyTab, setHistoryTab] = useState<'details' | 'obligations' | 'collections' | 'ledger'>('obligations');

    const cashInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

    const resolveDefaultAccountId = (method: PosPaymentMethodConfig): number => {
        if (method.default_financial_account_id) return method.default_financial_account_id;
        const type = method.method_type.toLowerCase();
        const match = receivingAccounts.find(
            (a) =>
                (type === 'cash' && a.account_type === 'cash') ||
                (type === 'mobile_banking' && a.account_type === 'mobile_wallet') ||
                (type === 'bank' && a.account_type === 'bank') ||
                (type === 'card' && a.account_type === 'card_settlement'),
        );
        return match?.id ?? receivingAccounts[0]?.id ?? 0;
    };

    const resetCustomerSettlementState = () => {
        setAdvToInvoice('0');
        setAdvToPrevious('0');
        setPayToPrevious('0');
        setExcessResolution('none');
        setAllocationMode('oldest_first');
        setManualAllocations({});
        setObligationsPage(null);
        setServerPreview(null);
    };

    useEffect(() => {
        if (!open) return;
        setError(null);
        setPaymentNotes('');
        resetCustomerSettlementState();
        setAdvanceExpanded(availAdv > 0);
        setPrevDueExpanded(prevDue > 0);
        setInvoiceLinesExpanded(false);
        setCustomerSwitchOpen(false);
        setCustomerSearch('');
        setIdempotencyKey(`chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);

        const defaultCash = paymentMethods.find((m) => m.method_type === 'cash') ?? paymentMethods[0];
        if (defaultCash) {
            const key = `t-${Date.now()}`;
            setTenders([
                {
                    tender_key: key,
                    payment_method_id: defaultCash.id,
                    financial_account_id: resolveDefaultAccountId(defaultCash),
                    tendered_amount: payableTotal.toFixed(2),
                    external_reference: '',
                    is_confirmed: defaultCash.method_type === 'cash' || (!defaultCash.requires_confirmation && !defaultCash.requires_clearance),
                },
            ]);
            if (defaultCash.method_type === 'cash') {
                window.setTimeout(() => cashInputRefs.current[key]?.select(), 80);
            }
        } else {
            setTenders([]);
        }
    }, [open]);

    // Reset customer-specific settlement selections if customer changes while modal is open
    const prevCustomerIdRef = useRef<number | null | undefined>(customerSummary?.customer_id);
    useEffect(() => {
        if (prevCustomerIdRef.current !== customerSummary?.customer_id) {
            prevCustomerIdRef.current = customerSummary?.customer_id;
            resetCustomerSettlementState();
            setAdvanceExpanded(availAdv > 0);
            setPrevDueExpanded(prevDue > 0);
        }
    }, [customerSummary?.customer_id]);

    const loadObligations = (page = 1, perPage = obligationsPerPage) => {
        if (!customerSummary?.customer_id || customerSummary.is_walk_in) return;
        axios
            .get(`/grocery/pos/customers/${customerSummary.customer_id}/obligations`, {
                params: { page, per_page: perPage },
            })
            .then((res) => setObligationsPage(res.data))
            .catch(() => {});
    };

    useEffect(() => {
        if (open && allocationMode === 'manual' && isRegistered) {
            loadObligations(1, obligationsPerPage);
        }
    }, [open, allocationMode, customerSummary?.customer_id, obligationsPerPage]);

    const settlementPayload = useMemo(
        () => ({
            advance_to_invoice: Number(advToInvoice || 0),
            advance_to_previous: Number(advToPrevious || 0),
            payment_to_previous: Number(payToPrevious || 0),
            excess_resolution: excessResolution,
            credit_term_days: Number(creditTermDays || 0),
            manual_obligations:
                allocationMode === 'manual'
                    ? Object.entries(manualAllocations)
                          .filter(([, amt]) => Number(amt || 0) > 0)
                          .map(([obId, amt]) => ({ obligation_id: Number(obId), allocated_amount: Number(amt) }))
                    : [],
        }),
        [advToInvoice, advToPrevious, payToPrevious, excessResolution, creditTermDays, allocationMode, manualAllocations],
    );

    // Debounced server-authoritative settlement preview
    useEffect(() => {
        if (!open) return;
        setPreviewLoading(true);
        const timer = window.setTimeout(() => {
            axios
                .post('/grocery/pos/settlement/preview', {
                    customer_id: customerSummary?.customer_id ?? null,
                    invoice_amount: payableTotal,
                    settlement: settlementPayload,
                    tenders: tenders
                        .filter((t) => Number(t.tendered_amount || 0) > 0)
                        .map((t) => {
                            const m = paymentMethods.find((x) => x.id === t.payment_method_id);
                            return {
                                tender_key: t.tender_key,
                                method_type: m?.method_type ?? 'cash',
                                tendered_amount: Number(t.tendered_amount || 0),
                                is_confirmed: t.is_confirmed,
                            };
                        }),
                })
                .then((res) => {
                    setServerPreview(res.data);
                })
                .catch((err: any) => {
                    setError(err?.response?.data?.message || 'Unable to preview settlement.');
                })
                .finally(() => setPreviewLoading(false));
        }, 90);
        return () => window.clearTimeout(timer);
    }, [open, payableTotal, customerSummary?.customer_id, settlementPayload, tenders, paymentMethods]);

    const addTender = (method: PosPaymentMethodConfig) => {
        const needsConfirm = method.method_type !== 'cash' && (method.requires_confirmation || method.requires_clearance);
        const rem = Math.max(0, Number(serverPreview?.amounts?.new_invoice_outstanding ?? payableTotal));
        const key = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setTenders((prev) => [
            ...prev,
            {
                tender_key: key,
                payment_method_id: method.id,
                financial_account_id: resolveDefaultAccountId(method),
                tendered_amount: rem > 0 ? rem.toFixed(2) : '',
                external_reference: '',
                is_confirmed: !needsConfirm,
            },
        ]);
        if (method.method_type === 'cash') {
            window.setTimeout(() => cashInputRefs.current[key]?.select(), 60);
        }
    };

    const updateTender = (tenderKey: string, patch: Partial<TenderRow>) => {
        setTenders((prev) => prev.map((r) => (r.tender_key === tenderKey ? { ...r, ...patch } : r)));
    };

    const fillRemainingOnTender = (tenderKey: string) => {
        const rem = Math.max(0, Number(serverPreview?.amounts?.new_invoice_outstanding ?? 0));
        const current = Number(tenders.find((t) => t.tender_key === tenderKey)?.tendered_amount || 0);
        updateTender(tenderKey, { tendered_amount: (current + rem).toFixed(2) });
    };

    // Validation & explicit disabled reason calculation
    const missingRefTender = tenders.find((t) => {
        const m = paymentMethods.find((x) => x.id === t.payment_method_id);
        return Boolean(m?.requires_reference && t.external_reference.trim() === '' && Number(t.tendered_amount || 0) > 0);
    });
    const missingAccountTender = tenders.find((t) => {
        const m = paymentMethods.find((x) => x.id === t.payment_method_id);
        return Boolean((m?.requires_receiving_account ?? true) && !t.financial_account_id && Number(t.tendered_amount || 0) > 0);
    });
    const unconfirmedTender = tenders.find((t) => !t.is_confirmed && Number(t.tendered_amount || 0) > 0);

    const disabledReason = useMemo(() => {
        if (submitting) return 'Checkout is currently posting...';
        if (paymentMethods.length === 0) return 'No active payment methods configured.';
        if (missingAccountTender) return 'Select a receiving account for all active payments.';
        if (missingRefTender) {
            const m = paymentMethods.find((x) => x.id === missingRefTender.payment_method_id);
            return `Enter Transaction Reference for ${m?.name ?? 'electronic payment'}.`;
        }
        if (unconfirmedTender) {
            const m = paymentMethods.find((x) => x.id === unconfirmedTender.payment_method_id);
            return `Confirm receipt for ${m?.name ?? 'electronic payment'} before completing sale.`;
        }
        if (previewLoading && !serverPreview) return 'Calculating authoritative settlement...';
        if (serverPreview && !serverPreview.approved && (serverPreview.errors ?? []).length > 0) {
            return serverPreview.errors[0];
        }
        if (!serverPreview) return 'Waiting for settlement validation...';
        return null;
    }, [submitting, paymentMethods, missingAccountTender, missingRefTender, unconfirmedTender, previewLoading, serverPreview]);

    const canSubmit = disabledReason === null && Boolean(serverPreview?.approved);

    const handleCompleteSale = async () => {
        if (!canSubmit) return;
        setSubmitting(true);
        setError(null);
        try {
            const activeTenders = tenders.filter((t) => Number(t.tendered_amount || 0) > 0);
            const payload = buildCheckoutPayload(idempotencyKey, activeTenders, paymentNotes, settlementPayload);
            const res = await axios.post('/grocery/pos/checkout', payload);
            onCheckoutSuccess(res.data);
            onOpenChange(false);
        } catch (err: any) {
            const firstErr = Object.values(err?.response?.data?.errors ?? {})?.[0] as string[] | undefined;
            setError(firstErr?.[0] || err?.response?.data?.message || err?.message || 'Unable to complete checkout.');
        } finally {
            setSubmitting(false);
        }
    };

    const amts = serverPreview?.amounts;
    const payCalc = serverPreview?.payment_calculation;
    const totalCashTendered = Number(payCalc?.total_cash_tendered || 0);
    const totalElectronicConfirmed = Number(payCalc?.total_electronic_confirmed || 0);
    const totalConfirmedTendered = Number(payCalc?.total_confirmed_tendered || 0);
    const cashChangeAmount = Number(amts?.cash_change_amount || 0);
    const netMoneyRetained = Number(amts?.net_money_retained || 0);
    const newInvoiceDue = Number(amts?.new_invoice_outstanding ?? payableTotal);
    const advAppliedTotal = Number(amts?.advance_applied_to_invoice || 0) + Number(amts?.advance_applied_to_previous || 0);
    const prevDueCollected = Number(amts?.payment_allocated_to_previous || 0) + Number(amts?.advance_applied_to_previous || 0);
    const totalMoneyRequired = Math.max(
        0,
        payableTotal - Number(amts?.advance_applied_to_invoice || 0) + Number(amts?.payment_allocated_to_previous || 0),
    );

    const filteredCustomers = useMemo(() => {
        const q = customerSearch.trim().toLowerCase();
        if (!q) return customers.slice(0, 30);
        return customers
            .filter(
                (c) =>
                    c.name.toLowerCase().includes(q) ||
                    (c.name_bn ?? '').toLowerCase().includes(q) ||
                    c.customer_code.toLowerCase().includes(q) ||
                    (c.primary_phone ?? '').toLowerCase().includes(q),
            )
            .slice(0, 30);
    }, [customers, customerSearch]);

    const currentCustomerObj = useMemo(
        () => customers.find((c) => c.id === customerSummary?.customer_id) ?? null,
        [customers, customerSummary?.customer_id],
    );

    const hasMissingMethodSetup = receivingAccounts.length === 0 || paymentMethods.length === 0;

    return (
        <>
            <FinancialWorkspaceDialog
                open={open}
                onOpenChange={onOpenChange}
                isSubmitting={submitting}
                maxWidthClassName="sm:w-[95vw] sm:max-w-[1200px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20 [&>button:last-child]:hover:opacity-100"
                headerClassName="border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 text-white [&_p]:!text-white/90"
                bodyClassName="min-h-0 flex-1 overflow-y-auto lg:overflow-hidden p-0"
                icon={<Receipt className="h-5 w-5 text-white" />}
                title="POS Checkout & Customer Settlement"
                subtitle={
                    customerSummary
                        ? `${customerSummary.name} · ${customerSummary.customer_code}${customerSummary.is_walk_in ? ' · Immediate Payment' : ''}`
                        : 'Walk-in Customer'
                }
                headerActions={
                    <div className="hidden items-center gap-2 sm:flex">
                        <Badge className="border-white/25 bg-white/15 font-mono text-xs text-white hover:bg-white/20">
                            Payable: {formatBdt(payableTotal)}
                        </Badge>
                    </div>
                }
                footer={
                    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                                Back to Cart
                            </Button>
                            {isRegistered && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setTenders([])}
                                    disabled={submitting}
                                    title="Clear payment tenders to settle using Credit or Available Advance"
                                >
                                    <Clock className="mr-1.5 h-3.5 w-3.5 text-amber-600" />
                                    Full Credit / Advance
                                </Button>
                            )}
                        </div>

                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                            {disabledReason && (
                                <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span>{disabledReason}</span>
                                </div>
                            )}
                            <Button
                                type="button"
                                disabled={!canSubmit}
                                onClick={handleCompleteSale}
                                className="h-10 bg-emerald-600 px-5 font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                            >
                                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                                {submitting ? 'Posting Sale...' : `Complete Sale & Preview (${formatBdt(payableTotal)})`}
                            </Button>
                        </div>
                    </div>
                }
            >
                <div className="grid grid-cols-1 lg:h-full lg:grid-cols-12">
                    {/* LEFT PANEL (58% — 7/12): Customer, Financial Cards, Payment Methods, Tenders & Account Adjustments */}
                    <div className="erp-scroll-region space-y-3.5 border-b p-4 text-xs sm:p-5 lg:col-span-7 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
                        {error && (
                            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Customer Identity & Quick History Bar */}
                        <div className="rounded-xl border bg-card p-3 shadow-xs">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <UserCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                                        <span className="text-sm font-bold">{customerSummary?.name ?? 'Walk-in Customer'}</span>
                                        <Badge variant="outline" className="font-mono text-[10px]">
                                            {customerSummary?.customer_code ?? 'WALK-IN'}
                                        </Badge>
                                        {currentCustomerObj?.primary_phone && (
                                            <Badge variant="secondary" className="font-mono text-[10px]">
                                                {currentCustomerObj.primary_phone}
                                            </Badge>
                                        )}
                                        {customerSummary?.group_name && (
                                            <Badge variant="outline" className="text-[10px]">
                                                {customerSummary.group_name}
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                        {!isRegistered ? (
                                            <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                                                <ShieldAlert className="h-3 w-3" />
                                                Credit Not Available — Walk-in Customer (Immediate Payment Required)
                                            </span>
                                        ) : (
                                            <>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'text-[10px]',
                                                        isCreditEligible
                                                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                            : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                                                    )}
                                                >
                                                    Credit: {customerSummary?.authorization_status ?? 'Not Approved'}
                                                </Badge>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'text-[10px]',
                                                        customerSummary?.is_initialized
                                                            ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                                                            : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                                                    )}
                                                >
                                                    Account: {customerSummary?.is_initialized ? 'Initialized' : 'Not Initialized'}
                                                </Badge>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    {customers.length > 0 && onCustomerChange && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-[11px]"
                                            onClick={() => setCustomerSwitchOpen((v) => !v)}
                                        >
                                            <ArrowRightLeft className="mr-1 h-3 w-3" />
                                            Change Customer
                                        </Button>
                                    )}
                                    {isRegistered && customerSummary?.customer_id && (
                                        <>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-7 px-2 text-[11px]"
                                                onClick={() => {
                                                    setHistoryTab('ledger');
                                                    setHistoryModalOpen(true);
                                                }}
                                            >
                                                <BookOpen className="mr-1 h-3 w-3 text-indigo-600" />
                                                Ledger & History
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {customerSwitchOpen && customers.length > 0 && onCustomerChange && (
                                <div className="mt-2.5 space-y-2 border-t pt-2.5">
                                    <div className="flex items-center gap-2">
                                        <Input
                                            value={customerSearch}
                                            onChange={(e) => setCustomerSearch(e.target.value)}
                                            placeholder="Search customer by name, বাংলা নাম, code, or phone..."
                                            className="h-8 text-xs"
                                        />
                                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setCustomerSwitchOpen(false)}>
                                            <X className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                    <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border bg-background p-1">
                                        {filteredCustomers.map((c) => (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => {
                                                    onCustomerChange(String(c.id));
                                                    setCustomerSwitchOpen(false);
                                                }}
                                                className={cn(
                                                    'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[11px] hover:bg-muted',
                                                    c.id === customerSummary?.customer_id && 'bg-indigo-500/10 font-semibold text-indigo-700 dark:text-indigo-300',
                                                )}
                                            >
                                                <span>
                                                    {c.name} <span className="font-mono text-muted-foreground">({c.customer_code})</span>
                                                </span>
                                                <span className="font-mono text-muted-foreground">{c.primary_phone ?? (c.is_walk_in ? 'Walk-in' : '—')}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* UI011 Colorful Financial Summary Cards */}
                        <div className={cn('grid grid-cols-2 gap-2.5', overdueDue > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4')}>
                            <MetricCard
                                title="Invoice Total"
                                value={formatBdt(payableTotal)}
                                subtitle="Current Sale"
                                icon={Receipt}
                                color="indigo"
                                variant="compact"
                                className="min-h-[86px] p-3"
                                index={0}
                            />
                            <MetricCard
                                title="Previous Due"
                                value={formatBdt(prevDue)}
                                subtitle="আগের বাকি"
                                icon={Clock}
                                color="rose"
                                variant="compact"
                                className="min-h-[86px] p-3"
                                index={1}
                            />
                            <MetricCard
                                title="Available Advance"
                                value={formatBdt(availAdv)}
                                subtitle="অগ্রিম"
                                icon={Coins}
                                color="emerald"
                                variant="compact"
                                className="min-h-[86px] p-3"
                                index={2}
                            />
                            <MetricCard
                                title="Credit Limit"
                                value={isRegistered ? formatBdt(availCredit) : 'None'}
                                subtitle={isRegistered ? `Limit: ${formatBdt(creditLimit)}` : 'Walk-in Customer'}
                                icon={ShieldCheck}
                                color="violet"
                                variant="compact"
                                className="min-h-[86px] p-3"
                                index={3}
                            />
                            {overdueDue > 0 && (
                                <MetricCard
                                    title="Overdue"
                                    value={formatBdt(overdueDue)}
                                    subtitle="Past Due"
                                    icon={AlertTriangle}
                                    color="amber"
                                    variant="compact"
                                    className="min-h-[86px] p-3"
                                    index={4}
                                />
                            )}
                        </div>

                        {/* Dynamic Payment Methods & Configuration Audit */}
                        <div className="rounded-xl border bg-card p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-foreground">Payment Methods</span>
                                {isRegistered && (
                                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium">
                                        <input
                                            type="checkbox"
                                            checked={excessResolution === 'create_advance'}
                                            onChange={(e) => setExcessResolution(e.target.checked ? 'create_advance' : 'none')}
                                        />
                                        <span>Keep excess payment as Customer Advance</span>
                                    </label>
                                )}
                            </div>

                            {hasMissingMethodSetup && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                                    <span>
                                        {receivingAccounts.length === 0
                                            ? 'No active receiving financial accounts are configured for this shop.'
                                            : 'No active payment methods are configured.'}
                                    </span>
                                    {canConfigurePayments && (
                                        <a
                                            href="/grocery/settings/payments"
                                            className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
                                        >
                                            <Settings className="h-3 w-3" />
                                            Configure Payments
                                        </a>
                                    )}
                                </div>
                            )}

                            <div className="flex flex-wrap gap-1.5">
                                {paymentMethods.map((m) => {
                                    const vis = getMethodVisual(m);
                                    const Icon = vis.icon;
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => addTender(m)}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                                                vis.cls,
                                            )}
                                        >
                                            <Icon className="h-3.5 w-3.5" />
                                            <span>{m.name}</span>
                                            <Plus className="h-3 w-3 opacity-70" />
                                        </button>
                                    );
                                })}
                                {canConfigurePayments && paymentMethods.length <= 2 && (
                                    <a
                                        href="/grocery/settings/payments"
                                        className="inline-flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1.5 text-[11px] text-muted-foreground hover:bg-muted"
                                    >
                                        <Settings className="h-3 w-3" />
                                        Add bKash / Nagad / Card
                                    </a>
                                )}
                            </div>

                            {/* Active Tender Rows (Cash Denomination Editor & Electronic Confirmation Editor) */}
                            {tenders.length > 0 && (
                                <div className="space-y-2 pt-1">
                                    {tenders.map((row, idx) => {
                                        const method = paymentMethods.find((m) => m.id === row.payment_method_id);
                                        const isCash = method?.method_type === 'cash';
                                        const needsConfirm = !isCash && (method?.requires_confirmation || method?.requires_clearance);
                                        return (
                                            <div key={row.tender_key} className="rounded-xl border bg-muted/20 p-2.5 space-y-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Badge variant="outline" className="font-semibold">
                                                        #{idx + 1} {method?.name ?? 'Payment'}
                                                    </Badge>
                                                    <select
                                                        value={row.financial_account_id}
                                                        onChange={(e) => updateTender(row.tender_key, { financial_account_id: Number(e.target.value) })}
                                                        className="h-8 flex-1 min-w-[140px] rounded-md border border-input bg-background px-2 text-xs"
                                                    >
                                                        {receivingAccounts.length === 0 && <option value={0}>No Receiving Account</option>}
                                                        {receivingAccounts.map((a) => (
                                                            <option key={a.id} value={a.id}>
                                                                {a.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <Input
                                                        ref={(el) => {
                                                            if (isCash) cashInputRefs.current[row.tender_key] = el;
                                                        }}
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        value={row.tendered_amount}
                                                        onChange={(e) => updateTender(row.tender_key, { tendered_amount: e.target.value })}
                                                        className="h-8 w-28 text-right font-mono text-sm font-bold"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-8 px-2 text-[11px]"
                                                        onClick={() => fillRemainingOnTender(row.tender_key)}
                                                    >
                                                        {isCash ? 'Exact' : 'Fill Rem.'}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 px-2 text-[11px] text-muted-foreground"
                                                        onClick={() => updateTender(row.tender_key, { tendered_amount: '0' })}
                                                    >
                                                        Clear
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8 text-destructive"
                                                        onClick={() => setTenders((prev) => prev.filter((r) => r.tender_key !== row.tender_key))}
                                                        title="Remove tender"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>

                                                {isCash && (
                                                    <div className="space-y-1.5">
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            <span className="mr-1 text-[10px] font-medium text-muted-foreground">Presets:</span>
                                                            {denominationPresets.map((amt) => (
                                                                <button
                                                                    key={amt}
                                                                    type="button"
                                                                    onClick={() => updateTender(row.tender_key, { tendered_amount: amt.toFixed(2) })}
                                                                    className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                                                                >
                                                                    ৳{amt}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-3 rounded-md bg-background/80 px-2.5 py-1 text-[11px] border">
                                                            <span>
                                                                Retained: <strong className="font-mono text-emerald-700 dark:text-emerald-400">{formatBdt(netMoneyRetained)}</strong>
                                                            </span>
                                                            <span>
                                                                Change: <strong className="font-mono text-indigo-700 dark:text-indigo-400">{formatBdt(cashChangeAmount)}</strong>
                                                            </span>
                                                            <span>
                                                                Remaining: <strong className={cn('font-mono', newInvoiceDue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400')}>{formatBdt(newInvoiceDue)}</strong>
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}

                                                {!isCash && (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Input
                                                            value={row.external_reference}
                                                            onChange={(e) => updateTender(row.tender_key, { external_reference: e.target.value })}
                                                            placeholder={method?.requires_reference ? 'Transaction ID / Ref *' : 'Optional Reference'}
                                                            className="h-8 flex-1 font-mono text-xs"
                                                        />
                                                        {needsConfirm && (
                                                            <label
                                                                className={cn(
                                                                    'flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium',
                                                                    row.is_confirmed
                                                                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                                        : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
                                                                )}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={row.is_confirmed}
                                                                    onChange={(e) => updateTender(row.tender_key, { is_confirmed: e.target.checked })}
                                                                />
                                                                <span>{row.is_confirmed ? 'Receipt Verified' : 'Confirm Receipt'}</span>
                                                            </label>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Registered Customer Advance Adjustment & Previous Due Collection */}
                        {isRegistered && availAdv > 0 && (
                            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                                <button
                                    type="button"
                                    onClick={() => setAdvanceExpanded((v) => !v)}
                                    className="flex w-full items-center justify-between text-left font-semibold text-emerald-800 dark:text-emerald-300"
                                >
                                    <span className="flex items-center gap-1.5">
                                        <Coins className="h-4 w-4" />
                                        Advance Adjustment (Available: {formatBdt(availAdv)})
                                    </span>
                                    {advanceExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </button>
                                {advanceExpanded && (
                                    <div className="mt-2.5 grid gap-2.5 border-t border-emerald-500/20 pt-2.5 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span>Apply to Current Invoice</span>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        className="font-semibold text-emerald-600 hover:underline"
                                                        onClick={() => setAdvToInvoice(Math.min(availAdv, payableTotal).toFixed(2))}
                                                    >
                                                        Max
                                                    </button>
                                                    <button type="button" className="text-muted-foreground hover:underline" onClick={() => setAdvToInvoice('0')}>
                                                        Clear
                                                    </button>
                                                </div>
                                            </div>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={advToInvoice}
                                                onChange={(e) => setAdvToInvoice(e.target.value)}
                                                className="h-8 bg-background font-mono text-xs"
                                            />
                                        </div>
                                        {prevDue > 0 && (
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-[11px]">
                                                    <span>Apply to Previous Dues</span>
                                                    <div className="flex gap-2">
                                                        <button
                                                            type="button"
                                                            className="font-semibold text-emerald-600 hover:underline"
                                                            onClick={() => {
                                                                const remAdv = Math.max(0, availAdv - Number(advToInvoice || 0));
                                                                setAdvToPrevious(Math.min(remAdv, prevDue).toFixed(2));
                                                            }}
                                                        >
                                                            Max
                                                        </button>
                                                        <button type="button" className="text-muted-foreground hover:underline" onClick={() => setAdvToPrevious('0')}>
                                                            Clear
                                                        </button>
                                                    </div>
                                                </div>
                                                <Input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    value={advToPrevious}
                                                    onChange={(e) => setAdvToPrevious(e.target.value)}
                                                    className="h-8 bg-background font-mono text-xs"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {isRegistered && prevDue > 0 && (
                            <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3">
                                <button
                                    type="button"
                                    onClick={() => setPrevDueExpanded((v) => !v)}
                                    className="flex w-full items-center justify-between text-left font-semibold text-rose-800 dark:text-rose-300"
                                >
                                    <span className="flex items-center gap-1.5">
                                        <Clock className="h-4 w-4" />
                                        Previous Due Collection (Outstanding: {formatBdt(prevDue)})
                                    </span>
                                    {prevDueExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </button>

                                {prevDueExpanded && (
                                    <div className="mt-2.5 space-y-2.5 border-t border-rose-500/20 pt-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => setPayToPrevious('0')}>
                                                    No Collection
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 px-2 text-[11px]"
                                                    onClick={() => {
                                                        const remDue = Math.max(0, prevDue - Number(advToPrevious || 0));
                                                        setPayToPrevious(remDue.toFixed(2));
                                                    }}
                                                >
                                                    Collect Full Due
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 px-2 text-[11px]"
                                                    onClick={() => {
                                                        setHistoryTab('obligations');
                                                        setHistoryModalOpen(true);
                                                    }}
                                                >
                                                    View Obligations
                                                </Button>
                                            </div>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={payToPrevious}
                                                onChange={(e) => setPayToPrevious(e.target.value)}
                                                className="h-8 w-32 bg-background text-right font-mono text-xs font-bold"
                                            />
                                        </div>

                                        {Number(advToPrevious || 0) + Number(payToPrevious || 0) > 0 && (
                                            <div className="space-y-2 pt-1">
                                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                    <span className="font-medium">Allocation Mode:</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAllocationMode('oldest_first')}
                                                        className={cn(
                                                            'rounded-md border px-2.5 py-1 font-medium',
                                                            allocationMode === 'oldest_first' ? 'border-indigo-600 bg-indigo-600 text-white' : 'bg-background',
                                                        )}
                                                    >
                                                        Oldest-First (Auto)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAllocationMode('manual')}
                                                        className={cn(
                                                            'rounded-md border px-2.5 py-1 font-medium',
                                                            allocationMode === 'manual' ? 'border-indigo-600 bg-indigo-600 text-white' : 'bg-background',
                                                        )}
                                                    >
                                                        Manual Invoice-Wise
                                                    </button>
                                                </div>

                                                {allocationMode === 'manual' && obligationsPage && (
                                                    <div className="space-y-1.5">
                                                        <div className="max-h-40 overflow-y-auto rounded-lg border bg-background">
                                                            <table className="w-full text-left text-[11px]">
                                                                <thead className="border-b bg-muted/40">
                                                                    <tr>
                                                                        <th className="px-2 py-1.5">Invoice / Ref</th>
                                                                        <th className="px-2 py-1.5">Due Date</th>
                                                                        <th className="px-2 py-1.5 text-right">Remaining</th>
                                                                        <th className="px-2 py-1.5 text-right">Allocate</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y">
                                                                    {obligationsPage.data.map((ob) => (
                                                                        <tr key={ob.id}>
                                                                            <td className="px-2 py-1 font-mono">{ob.reference_number}</td>
                                                                            <td className="px-2 py-1">{ob.due_date || '—'}</td>
                                                                            <td className="px-2 py-1 text-right font-mono">{formatBdt(ob.remaining_amount)}</td>
                                                                            <td className="px-2 py-1 text-right">
                                                                                <Input
                                                                                    type="number"
                                                                                    step="0.01"
                                                                                    min="0"
                                                                                    value={manualAllocations[ob.id] ?? ''}
                                                                                    onChange={(e) =>
                                                                                        setManualAllocations((p) => ({ ...p, [ob.id]: e.target.value }))
                                                                                    }
                                                                                    className="ml-auto h-7 w-24 text-right font-mono text-[11px]"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                                            <select
                                                                value={obligationsPerPage}
                                                                onChange={(e) => setObligationsPerPage(Number(e.target.value))}
                                                                className="h-7 rounded border border-input bg-background px-2 text-[11px]"
                                                            >
                                                                {[10, 25, 50, 100].map((n) => (
                                                                    <option key={n} value={n}>
                                                                        {n} / page
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <div className="flex items-center gap-1.5">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 px-2 text-[11px]"
                                                                    disabled={obligationsPage.current_page <= 1}
                                                                    onClick={() => loadObligations(obligationsPage.current_page - 1)}
                                                                >
                                                                    Prev
                                                                </Button>
                                                                <span>
                                                                    {obligationsPage.current_page} / {obligationsPage.last_page}
                                                                </span>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 px-2 text-[11px]"
                                                                    disabled={obligationsPage.current_page >= obligationsPage.last_page}
                                                                    onClick={() => loadObligations(obligationsPage.current_page + 1)}
                                                                >
                                                                    Next
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Credit Terms when New Invoice Due > 0 */}
                        {isRegistered && newInvoiceDue > 0 && (
                            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
                                        <Calendar className="h-4 w-4" />
                                        Credit Sale Terms (New Invoice Due: {formatBdt(newInvoiceDue)})
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={creditTermDays}
                                            onChange={(e) => setCreditTermDays(e.target.value)}
                                            className="h-7 rounded border border-input bg-background px-2 text-xs"
                                        >
                                            <option value="0">Due Today</option>
                                            <option value="7">7 Days</option>
                                            <option value="15">15 Days</option>
                                            <option value="30">30 Days</option>
                                        </select>
                                        {serverPreview?.effective_due_date && (
                                            <Badge variant="outline" className="font-mono text-[10px]">
                                                Due: {serverPreview.effective_due_date}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-[11px] text-amber-900 dark:text-amber-200">
                                    <div>Approved Limit: <strong className="font-mono">{formatBdt(creditLimit)}</strong></div>
                                    <div>Projected Exposure: <strong className="font-mono">{formatBdt(amts?.final_gross_outstanding ?? 0)}</strong></div>
                                    <div>Remaining Credit: <strong className="font-mono">{formatBdt(Math.max(0, creditLimit - Number(amts?.final_gross_outstanding ?? 0)))}</strong></div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT PANEL (42% — 5/12): Invoice Financial Breakdown & Complete Settlement Summary */}
                    <div className="erp-scroll-region space-y-3.5 bg-muted/15 p-4 text-xs sm:p-5 lg:col-span-5 lg:min-h-0 lg:overflow-y-auto">
                        {/* Authoritative G057-G059 Invoice Financial Breakdown */}
                        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                            <div className="flex items-center justify-between border-b bg-indigo-500/10 px-3.5 py-2">
                                <span className="font-bold text-sm text-indigo-900 dark:text-indigo-200">Invoice Summary</span>
                                {invoiceBreakdown?.cartLines && invoiceBreakdown.cartLines.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setInvoiceLinesExpanded((v) => !v)}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                                    >
                                        {invoiceLinesExpanded ? 'Hide Items' : `View ${invoiceBreakdown.cartLines.length} Item(s)`}
                                        {invoiceLinesExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                    </button>
                                )}
                            </div>
                            <div className="p-3.5 space-y-2">

                            {invoiceLinesExpanded && invoiceBreakdown?.cartLines && (
                                <div className="max-h-36 divide-y overflow-y-auto rounded-lg border bg-muted/20 px-2.5 py-1 text-[11px]">
                                    {invoiceBreakdown.cartLines.map((line) => (
                                        <div key={line.draft_line_id} className="flex items-center justify-between gap-2 py-1">
                                            <span className="truncate">
                                                {line.name} × {line.quantity} {line.unit_short_name}
                                            </span>
                                            <span className="font-mono font-semibold">{formatBdt(line.final_payable_amount ?? line.final_line_amount ?? line.gross_line_amount ?? 0)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {invoiceBreakdown ? (
                                <div className="space-y-1 text-[11px]">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Gross Product Subtotal</span>
                                        <span className="font-mono">{formatBdt(invoiceBreakdown.grossSubtotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                        <span>Product Discounts</span>
                                        <span className="font-mono">-{formatBdt(invoiceBreakdown.productDiscountTotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                        <span>Additional Invoice Discount</span>
                                        <span className="font-mono">-{formatBdt(invoiceBreakdown.invoiceDiscountAmount)}</span>
                                    </div>
                                    <div className="flex justify-between border-t pt-1 font-medium">
                                        <span>Discounted Subtotal</span>
                                        <span className="font-mono">{formatBdt(invoiceBreakdown.discountedSubtotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Included VAT (already inside price)</span>
                                        <span className="font-mono">{formatBdt(invoiceBreakdown.includedTaxTotal)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Additional VAT / Tax</span>
                                        <span className="font-mono">+{formatBdt(invoiceBreakdown.additionalTaxTotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Total Applicable Tax</span>
                                        <span className="font-mono">{formatBdt(invoiceBreakdown.totalTax)}</span>
                                    </div>
                                    <div className="flex justify-between border-t pt-1.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">
                                        <span>Final Current Invoice Total</span>
                                        <span className="font-mono">{formatBdt(invoiceBreakdown.finalPayableTotal)}</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-between text-sm font-bold text-indigo-700 dark:text-indigo-300">
                                    <span>Final Current Invoice Total</span>
                                    <span className="font-mono">{formatBdt(payableTotal)}</span>
                                </div>
                            )}
                            </div>
                        </div>

                        {/* Complete Settlement Summary */}
                        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                            <div className="flex items-center justify-between border-b bg-emerald-500/10 px-3.5 py-2">
                                <span className="font-bold text-sm text-emerald-900 dark:text-emerald-200">Settlement Summary</span>
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        'text-[10px] font-semibold',
                                        newInvoiceDue > 0
                                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                                    )}
                                >
                                    {newInvoiceDue > 0 ? `Remaining: ${formatBdt(newInvoiceDue)}` : 'Fully Covered'}
                                </Badge>
                            </div>
                            <div className="p-3.5 space-y-2">
                            <div className="space-y-1 text-[11px]">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Current Invoice Total</span>
                                    <span className="font-mono font-semibold">{formatBdt(payableTotal)}</span>
                                </div>
                                {isRegistered && (
                                    <>
                                        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                            <span>Existing Advance Applied</span>
                                            <span className="font-mono">-{formatBdt(advAppliedTotal)}</span>
                                        </div>
                                        <div className="flex justify-between text-rose-700 dark:text-rose-400">
                                            <span>Previous Due Collection</span>
                                            <span className="font-mono">+{formatBdt(prevDueCollected)}</span>
                                        </div>
                                    </>
                                )}
                                <div className="flex justify-between border-t pt-1 font-semibold">
                                    <span>Total Money Required</span>
                                    <span className="font-mono">{formatBdt(totalMoneyRequired)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Cash Tendered</span>
                                    <span className="font-mono">{formatBdt(totalCashTendered)}</span>
                                </div>
                                {totalElectronicConfirmed > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Electronic Confirmed</span>
                                        <span className="font-mono">{formatBdt(totalElectronicConfirmed)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Total Confirmed Payment</span>
                                    <span className="font-mono font-semibold">{formatBdt(totalConfirmedTendered)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                                    <span>Cash Change to Customer</span>
                                    <span className="font-mono">{formatBdt(cashChangeAmount)}</span>
                                </div>
                                <div className="flex justify-between border-t pt-1 font-bold">
                                    <span>Net Money Retained</span>
                                    <span className="font-mono">{formatBdt(netMoneyRetained)}</span>
                                </div>
                            </div>

                            {/* Post-Sale Balances */}
                            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t text-[11px]">
                                <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-2">
                                    <div className="text-[10px] text-muted-foreground">New Invoice Due</div>
                                    <div className="font-mono font-bold text-rose-700 dark:text-rose-300">{formatBdt(newInvoiceDue)}</div>
                                </div>
                                <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-2">
                                    <div className="text-[10px] text-muted-foreground">Final Gross Outstanding</div>
                                    <div className="font-mono font-bold text-rose-700 dark:text-rose-300">
                                        {formatBdt(amts?.final_gross_outstanding ?? newInvoiceDue)}
                                    </div>
                                </div>
                                {isRegistered && (
                                    <>
                                        <div className="rounded-lg border bg-muted/30 p-2">
                                            <div className="text-[10px] text-muted-foreground">Previous Due Remaining</div>
                                            <div className="font-mono font-bold">{formatBdt(amts?.remaining_previous_outstanding ?? prevDue)}</div>
                                        </div>
                                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2">
                                            <div className="text-[10px] text-muted-foreground">Remaining Advance</div>
                                            <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                                                {formatBdt(amts?.remaining_advance_after ?? availAdv)}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">Settlement / Payment Note</label>
                            <Input
                                value={paymentNotes}
                                onChange={(e) => setPaymentNotes(e.target.value)}
                                placeholder="Optional settlement / payment note..."
                                className="h-8 bg-background text-xs"
                            />
                        </div>
                    </div>
                </div>
            </FinancialWorkspaceDialog>

            {/* Shared Customer Financial History Modal (preserves checkout state while open) */}
            {isRegistered && customerSummary?.customer_id && (
                <POSCustomerFinancialModal
                    open={historyModalOpen}
                    onOpenChange={setHistoryModalOpen}
                    customerId={String(customerSummary.customer_id)}
                    initialTab={historyTab}
                />
            )}
        </>
    );
}
