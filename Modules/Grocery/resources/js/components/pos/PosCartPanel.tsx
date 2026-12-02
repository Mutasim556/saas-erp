import axios from 'axios';
import {
    AlertCircle,
    AlertTriangle,
    BookOpen,
    Check,
    ChevronDown,
    ChevronsUpDown,
    ChevronUp,
    Eye,
    FileText,
    Info,
    Layers,
    Minus,
    MoreHorizontal,
    PauseCircle,
    Pencil,
    Percent,
    Plus,
    Receipt,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldCheck,
    ShoppingCart,
    StickyNote,
    Trash2,
    UserCheck,
    UserPlus,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';
import { POSCustomerFinancialModal } from './POSCustomerFinancialModal';
import {
    computeLineSubtotal,
    formatBdt,
    getDisplayVariant,
    type PosCartItem,
    type PosCustomer,
    type PosCustomerSummary,
    type PosDiscountPolicySummary,
    type PosDiscountReason,
    type PosInvoiceDiscountState,
    type PosPricingMode,
    type PosUnitOption,
} from './PosTypes';

interface PosCartPanelProps {
    customers: PosCustomer[];
    customerId: string;
    customerSummary: PosCustomerSummary | null;
    onCustomerChange: (id: string, addedCustomer?: PosCustomer, summary?: PosCustomerSummary) => void;
    pricingMode: PosPricingMode;
    onPricingModeChange: (mode: PosPricingMode) => void;
    canOverrideTier: boolean;
    canOverridePrice: boolean;
    cart: PosCartItem[];
    activeLineId: string | null;
    onSelectLine: (lineId: string) => void;
    draftNotes: string;
    onDraftNotesChange: (notes: string) => void;
    syncStatus: 'idle' | 'saving' | 'saved' | 'conflict' | 'error';
    cartError: string | null;
    onDismissCartError: () => void;
    lastRemoved: PosCartItem | null;
    onUndoRemove: () => void;
    conflictMessage: string | null;
    onReloadLatestDraft: () => void;
    subtotal: number;
    totalProductDiscounts: number;
    subtotalAfterProductDiscounts: number;
    invoiceDiscount: PosInvoiceDiscountState;
    invoiceDiscountAmount: number;
    totalDiscountSavings: number;
    finalBeforeTax: number;
    includedTaxTotal: number;
    additionalTaxTotal: number;
    totalTax: number;
    finalPayableTotal: number;
    onOpenTaxBreakdown: () => void;
    discountPolicy?: PosDiscountPolicySummary | null;
    discountReasons: PosDiscountReason[];
    canExceedDiscountLimit: boolean;
    hasValidationErrors: boolean;
    onStepQty: (lineId: string, delta: number) => void;
    onSetQty: (lineId: string, rawValue: string) => void;
    onRemoveLine: (lineId: string) => void;
    onUpdateLineNotes: (lineId: string, notes: string) => void;
    onChangeUnit: (lineId: string, unit: PosUnitOption) => void;
    onOpenUnitModal?: (line: PosCartItem) => void;
    onOpenPriceDetails?: (line: PosCartItem) => void;
    onOpenPriceOverride?: (line: PosCartItem) => void;
    onOpenLineDiscount?: (line: PosCartItem) => void;
    onApproveLineDiscount?: (line: PosCartItem) => void;
    onApplyInvoiceDiscount: (next: Partial<PosInvoiceDiscountState>) => void;
    onApproveInvoiceDiscount?: () => void;
    onApplyLatestPrice: (lineId: string) => void;
    onClearCart: () => void;
    editingDraftInvoice?: { id: number; draft_reference: string; version: number } | null;
    savingDraftInvoice?: boolean;
    onSaveDraftInvoice?: () => void;
    onPreviewInvoice?: () => void;
    canCheckout?: boolean;
    onOpenCheckout?: () => void;
    onHoldSale?: () => void;
    holdingSale?: boolean;
    heldCount?: number;
    onOpenHeldSales?: () => void;
    mobileCartOpen: boolean;
    onCloseMobileCart: () => void;
}

export function PosCartPanel({
    customers,
    customerId,
    customerSummary,
    onCustomerChange,
    pricingMode,
    onPricingModeChange,
    canOverrideTier,
    canOverridePrice,
    cart,
    activeLineId,
    onSelectLine,
    draftNotes,
    onDraftNotesChange,
    syncStatus,
    cartError,
    onDismissCartError,
    lastRemoved,
    onUndoRemove,
    conflictMessage,
    onReloadLatestDraft,
    subtotal,
    totalProductDiscounts,
    subtotalAfterProductDiscounts,
    invoiceDiscount,
    invoiceDiscountAmount,
    totalDiscountSavings,
    finalBeforeTax,
    includedTaxTotal,
    additionalTaxTotal,
    totalTax,
    finalPayableTotal,
    onOpenTaxBreakdown,
    discountPolicy,
    discountReasons,
    canExceedDiscountLimit,
    hasValidationErrors,
    onStepQty,
    onSetQty,
    onRemoveLine,
    onUpdateLineNotes,
    onChangeUnit,
    onOpenUnitModal,
    onOpenPriceDetails,
    onOpenPriceOverride,
    onOpenLineDiscount,
    onApproveLineDiscount,
    onApplyInvoiceDiscount,
    onApproveInvoiceDiscount,
    onApplyLatestPrice,
    onClearCart,
    editingDraftInvoice = null,
    savingDraftInvoice = false,
    onSaveDraftInvoice,
    onPreviewInvoice,
    canCheckout = false,
    onOpenCheckout,
    onHoldSale,
    holdingSale = false,
    heldCount = 0,
    onOpenHeldSales,
    mobileCartOpen,
    onCloseMobileCart,
}: PosCartPanelProps) {
    const [customerList, setCustomerList] = useState<PosCustomer[]>(customers);
    const [customerSearch, setCustomerSearch] = useState('');
    const [searchingCustomers, setSearchingCustomers] = useState(false);
    const [newCustomerOpen, setNewCustomerOpen] = useState(false);
    const [creatingCustomer, setCreatingCustomer] = useState(false);
    const [newCustError, setNewCustError] = useState<string | null>(null);
    const [newCust, setNewCust] = useState({
        name: '',
        name_bn: '',
        primary_phone: '',
        address_line: '',
        pricing_preference: 'retail',
    });

    const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
    const [financialModalOpen, setFinancialModalOpen] = useState(false);
    const [customerComboOpen, setCustomerComboOpen] = useState(false);
    const [notesExpanded, setNotesExpanded] = useState(false);
    const [discountExpanded, setDiscountExpanded] = useState(false);
    const [editingNoteLineId, setEditingNoteLineId] = useState<string | null>(null);
    const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
    const [invInputDraft, setInvInputDraft] = useState('');

    const custSearchDebounce = useRef<number | null>(null);
    const customerComboRef = useRef<HTMLDivElement | null>(null);
    const cartScrollRef = useRef<HTMLDivElement | null>(null);
    const prevCartLengthRef = useRef<number>(cart.length);

    useEffect(() => {
        if (cart.length > prevCartLengthRef.current && activeLineId && cartScrollRef.current) {
            const target = cartScrollRef.current.querySelector(`[data-cart-line-id="${activeLineId}"]`);
            if (target instanceof HTMLElement) {
                target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }
        prevCartLengthRef.current = cart.length;
    }, [cart.length, activeLineId]);

    useEffect(() => {
        if (!customerComboOpen) return;
        const onDocClick = (e: MouseEvent) => {
            if (customerComboRef.current && !customerComboRef.current.contains(e.target as Node)) {
                setCustomerComboOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [customerComboOpen]);

    const handleCustomerSearch = (val: string) => {
        setCustomerSearch(val);
        if (custSearchDebounce.current !== null) {
            window.clearTimeout(custSearchDebounce.current);
        }
        const trimmed = val.trim();
        if (trimmed.length === 0) {
            setCustomerList(customers);
            return;
        }
        if (trimmed.length < 2) return;

        custSearchDebounce.current = window.setTimeout(async () => {
            setSearchingCustomers(true);
            try {
                const res = await axios.get('/grocery/pos/customers', { params: { search: trimmed } });
                setCustomerList(res.data.customers ?? []);
            } finally {
                setSearchingCustomers(false);
            }
        }, 220);
    };

    const handleCreateCustomer = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreatingCustomer(true);
        setNewCustError(null);
        try {
            const res = await axios.post('/grocery/pos/customers', newCust);
            const created: PosCustomer = res.data.customer;
            const summary: PosCustomerSummary = res.data.summary;
            setCustomerList((prev) => [created, ...prev]);
            onCustomerChange(String(created.id), created, summary);
            setNewCustomerOpen(false);
            setNewCust({ name: '', name_bn: '', primary_phone: '', address_line: '', pricing_preference: 'retail' });
        } catch (err: any) {
            setNewCustError(err?.response?.data?.message ?? 'Unable to register customer.');
        } finally {
            setCreatingCustomer(false);
        }
    };

    const selectedCustomer =
        customerList.find((c) => String(c.id) === String(customerId)) ??
        customers.find((c) => String(c.id) === String(customerId));
    const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
    const retailLinesCount = cart.filter((c) => c.resolved_tier !== 'wholesale').length;
    const wholesaleLinesCount = cart.filter((c) => c.resolved_tier === 'wholesale').length;
    const warningLinesCount = cart.filter((c) => c.validation_status !== 'valid').length;
    const wholesaleAllowed =
        !selectedCustomer?.is_walk_in && (Boolean(selectedCustomer?.wholesale_eligible) || canOverrideTier);

    return (
        <aside
            className={cn(
                mobileCartOpen ? 'fixed inset-0 z-50 flex' : 'hidden',
                'h-full min-h-0 min-w-0 flex-col overflow-hidden bg-card lg:static lg:col-span-5 lg:flex',
            )}
        >
            {/* Unified Searchable Customer Combobox, Financial Strip & Compact Pricing Mode */}
            <div className="shrink-0 space-y-2 border-b bg-muted/20 px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                    <div ref={customerComboRef} className="relative flex-1 min-w-0">
                        <button
                            type="button"
                            onClick={() => setCustomerComboOpen((o) => !o)}
                            aria-expanded={customerComboOpen}
                            aria-label="Select or search customer"
                            className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-xs shadow-2xs transition-colors hover:border-emerald-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <span className="flex min-w-0 items-center gap-1.5 truncate">
                                <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span className="truncate font-medium text-foreground">
                                    {selectedCustomer
                                        ? `${selectedCustomer.customer_code} — ${selectedCustomer.name}`
                                        : 'Select customer...'}
                                </span>
                                {selectedCustomer?.primary_phone && (
                                    <span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground sm:inline">
                                        ({selectedCustomer.primary_phone})
                                    </span>
                                )}
                                {selectedCustomer?.is_walk_in && (
                                    <Badge variant="outline" className="hidden shrink-0 border-sky-500/30 bg-sky-500/10 px-1.5 py-0 text-[10px] text-sky-700 sm:inline-flex dark:text-sky-300">
                                        Walk-in
                                    </Badge>
                                )}
                            </span>
                            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        </button>

                        {customerComboOpen && (
                            <div className="absolute top-10 left-0 z-50 w-full min-w-[280px] rounded-xl border bg-popover p-2 shadow-lg">
                                <div className="relative mb-1.5">
                                    <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                    <Input
                                        autoFocus
                                        value={customerSearch}
                                        onChange={(e) => handleCustomerSearch(e.target.value)}
                                        placeholder="Search name, বাংলা, code, 01/+8801..."
                                        className="h-8 bg-background pl-8 pr-7 text-xs"
                                    />
                                    {customerSearch && (
                                        <button
                                            type="button"
                                            onClick={() => handleCustomerSearch('')}
                                            className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
                                            aria-label="Clear customer search"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                                <div className="erp-scroll-region max-h-56 space-y-0.5 overflow-y-auto">
                                    {searchingCustomers && (
                                        <div className="px-2 py-2 text-center text-[11px] text-muted-foreground">Searching...</div>
                                    )}
                                    {!searchingCustomers && customerList.length === 0 && (
                                        <div className="px-2 py-2 text-center text-[11px] text-muted-foreground">No matching customers</div>
                                    )}
                                    {customerList.map((c) => {
                                        const isSelected = String(c.id) === String(customerId);
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => {
                                                    onCustomerChange(String(c.id));
                                                    setCustomerComboOpen(false);
                                                }}
                                                className={cn(
                                                    'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
                                                    isSelected ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'hover:bg-muted/60',
                                                )}
                                            >
                                                <div className="min-w-0">
                                                    <div className="truncate font-medium">
                                                        {c.customer_code} — {c.name}
                                                        {c.name_bn ? ` (${c.name_bn})` : ''}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                                        {c.primary_phone && <span className="font-mono">{c.primary_phone}</span>}
                                                        <span className="capitalize">{c.pricing_preference}</span>
                                                        {c.is_walk_in && <span className="text-sky-600 dark:text-sky-400">Walk-in (Cash Only)</span>}
                                                    </div>
                                                </div>
                                                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    <Dialog open={newCustomerOpen} onOpenChange={setNewCustomerOpen}>
                        <DialogTrigger asChild>
                            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 shrink-0">
                                <UserPlus className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="hidden sm:inline">Quick Add</span>
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Quick Register Customer</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleCreateCustomer} className="space-y-3">
                                {newCustError && (
                                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                                        {newCustError}
                                    </div>
                                )}
                                <div className="space-y-1">
                                    <Label>Customer Name (English) *</Label>
                                    <Input
                                        required
                                        value={newCust.name}
                                        onChange={(e) => setNewCust((p) => ({ ...p, name: e.target.value }))}
                                        placeholder="e.g. Rahim Store"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label>Bangla Name (Optional)</Label>
                                    <Input
                                        value={newCust.name_bn}
                                        onChange={(e) => setNewCust((p) => ({ ...p, name_bn: e.target.value }))}
                                        placeholder="যেমন: রহিম স্টোর"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label>Mobile Phone</Label>
                                        <Input
                                            value={newCust.primary_phone}
                                            onChange={(e) => setNewCust((p) => ({ ...p, primary_phone: e.target.value }))}
                                            placeholder="017XXXXXXXX"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Pricing Tier</Label>
                                        <Select
                                            value={newCust.pricing_preference}
                                            onValueChange={(v) => setNewCust((p) => ({ ...p, pricing_preference: v }))}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="retail">Retail</SelectItem>
                                                <SelectItem value="wholesale">Wholesale</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <Label>Address (Optional)</Label>
                                    <Input
                                        value={newCust.address_line}
                                        onChange={(e) => setNewCust((p) => ({ ...p, address_line: e.target.value }))}
                                        placeholder="Area / road"
                                    />
                                </div>
                                <Button type="submit" disabled={creatingCustomer} className="w-full bg-emerald-600 text-white hover:bg-emerald-700">
                                    {creatingCustomer ? 'Saving...' : 'Save & Select Customer'}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>

                    {mobileCartOpen && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={onCloseMobileCart}
                            className="h-9 w-9 lg:hidden"
                            aria-label="Close cart"
                        >
                            <X className="h-5 w-5" />
                        </Button>
                    )}
                </div>

                {customerSummary && !customerSummary.is_walk_in && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <div className="flex flex-1 items-center justify-between gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/8 px-2 py-1 min-w-[115px]">
                            <span className="truncate text-[10px] text-muted-foreground">Prev Due · আগের বাকি</span>
                            <span className="font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                                {customerSummary.is_initialized ? formatBdt(customerSummary.current_exposure) : 'Uninit.'}
                            </span>
                        </div>
                        <div className="flex flex-1 items-center justify-between gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-2 py-1 min-w-[110px]">
                            <span className="truncate text-[10px] text-muted-foreground">Advance · অগ্রিম</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                {customerSummary.is_initialized ? formatBdt(customerSummary.available_advance) : 'Uninit.'}
                            </span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-[11px] text-indigo-600 dark:text-indigo-400"
                            onClick={() => setFinancialModalOpen(true)}
                            title="Open Customer Account, Ledger & Statements"
                        >
                            <BookOpen className="h-3 w-3" />
                            <span className="hidden sm:inline">Account</span>
                        </Button>
                    </div>
                )}

                {/* G057 Compact Segmented Pricing Mode Selector */}
                <div className="grid grid-cols-3 gap-1 rounded-lg border bg-background/70 p-0.5" role="group" aria-label="POS Pricing Mode">
                    <button
                        type="button"
                        onClick={() => onPricingModeChange('automatic')}
                        className={cn(
                            'rounded-md px-2 py-1 text-center text-[11px] font-semibold transition-all motion-reduce:transition-none',
                            pricingMode === 'automatic'
                                ? 'bg-teal-600 text-white shadow-2xs'
                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                        )}
                    >
                        Auto <span className="hidden xl:inline text-[10px] font-normal opacity-90">· স্বয়ংক্রিয়</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onPricingModeChange('retail')}
                        className={cn(
                            'rounded-md px-2 py-1 text-center text-[11px] font-semibold transition-all motion-reduce:transition-none',
                            pricingMode === 'retail'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                        )}
                    >
                        Retail <span className="hidden xl:inline text-[10px] font-normal opacity-90">· খুচরা</span>
                    </button>
                    <button
                        type="button"
                        disabled={!wholesaleAllowed}
                        onClick={() => wholesaleAllowed && onPricingModeChange('wholesale')}
                        title={
                            wholesaleAllowed
                                ? 'Apply wholesale pricing tier'
                                : 'Wholesale pricing requires wholesale eligibility or manager authorization'
                        }
                        className={cn(
                            'rounded-md px-2 py-1 text-center text-[11px] font-semibold transition-all motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-45',
                            pricingMode === 'wholesale'
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                        )}
                    >
                        Wholesale <span className="hidden xl:inline text-[10px] font-normal opacity-90">· পাইকারি</span>
                    </button>
                </div>
            </div>

            {/* Alerts: Multi-tab Conflict / Cart Error / Undo Remove */}
            {(conflictMessage || cartError || lastRemoved) && (
                <div className="shrink-0 space-y-1.5 border-b bg-muted/10 px-4 py-2 text-xs">
                    {conflictMessage && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-amber-800 dark:text-amber-300">
                            <span className="flex items-center gap-1.5 font-medium">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                {conflictMessage}
                            </span>
                            <Button type="button" size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={onReloadLatestDraft}>
                                <RefreshCw className="mr-1 h-3 w-3" /> Reload
                            </Button>
                        </div>
                    )}
                    {cartError && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-rose-700 dark:text-rose-300">
                            <span className="flex items-center gap-1.5 font-medium">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                {cartError}
                            </span>
                            <button type="button" onClick={onDismissCartError} aria-label="Dismiss error">
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                    {lastRemoved && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-sky-800 dark:text-sky-300">
                            <span>Removed <strong>{lastRemoved.name}</strong></span>
                            <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={onUndoRemove}>
                                <RotateCcw className="mr-1 h-3 w-3" /> Undo
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {/* Scrollable Draft Cart Items */}
            <div ref={cartScrollRef} className="erp-scroll-region min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
                {cart.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 p-6 text-center text-muted-foreground">
                        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                            <ShoppingCart className="h-6 w-6" />
                        </div>
                        <p className="text-sm font-semibold text-foreground">Draft Cart is Empty</p>
                        <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                            Scan a barcode or tap an eligible product card to add it to this non-posting draft cart.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-1.5">
                        {cart.map((item) => {
                            const isActive = activeLineId === item.draft_line_id;
                            const variantLabel = getDisplayVariant(item);
                            const CategoryIcon = getCategoryIcon(item.category_icon);
                            const colorScheme = getCategoryColor(item.category_color);
                            const unitPrice = Number(item.resolved_price ?? 0);
                            const lineTotal = computeLineSubtotal(item.quantity, item.resolved_price);
                            const hasMultipleUnits = (item.available_units?.length ?? 0) > 1;
                            const qtyDisplay = qtyDrafts[item.draft_line_id] ?? String(item.quantity);

                            return (
                                <div
                                    key={item.draft_line_id}
                                    data-cart-line-id={item.draft_line_id}
                                    onClick={() => onSelectLine(item.draft_line_id)}
                                    className={cn(
                                        'rounded-xl border bg-background p-2 shadow-2xs transition-all motion-reduce:transition-none',
                                        isActive
                                            ? 'border-l-4 border-l-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/20'
                                            : 'border-border/80 hover:border-emerald-500/40',
                                        item.validation_status !== 'valid' && 'border-l-4 border-l-rose-500 bg-rose-500/5',
                                    )}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                                        <div className="flex min-w-[140px] flex-1 items-center gap-2">
                                            {item.image_path ? (
                                                <img
                                                    src={`/storage/${item.image_path}`}
                                                    alt={item.name}
                                                    className="h-8 w-8 shrink-0 rounded-lg border object-cover"
                                                />
                                            ) : (
                                                <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', colorScheme.iconClass)}>
                                                    <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                                </div>
                                            )}

                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-xs font-semibold text-foreground">{item.name}</div>
                                                <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                                                    {variantLabel && <span className="truncate max-w-[100px]">{variantLabel} ·</span>}
                                                    <span className="font-mono">
                                                        {formatBdt(unitPrice)}/{item.unit_short_name}
                                                    </span>
                                                    {Number(item.unit_conversion_factor || 1) !== 1 && (
                                                        <span className="rounded bg-indigo-500/10 px-1 py-0 font-mono text-[9px] text-indigo-700 dark:text-indigo-300">
                                                            ={item.base_quantity} {item.base_unit_short_name ?? 'base'}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onStepQty(item.draft_line_id, -1);
                                                }}
                                                aria-label={`Decrease quantity of ${item.name}`}
                                            >
                                                <Minus className="h-3 w-3" />
                                            </Button>
                                            <Input
                                                type="number"
                                                step={item.allow_decimal ? `0.${'0'.repeat(Math.max(0, (item.decimal_precision ?? 3) - 1))}1` : '1'}
                                                min="0.001"
                                                aria-label={`Quantity of ${item.name}`}
                                                value={qtyDisplay}
                                                onClick={(e) => e.stopPropagation()}
                                                onChange={(e) => setQtyDrafts((p) => ({ ...p, [item.draft_line_id]: e.target.value }))}
                                                onBlur={() => {
                                                    const val = qtyDrafts[item.draft_line_id];
                                                    if (val !== undefined) {
                                                        onSetQty(item.draft_line_id, val);
                                                        setQtyDrafts((p) => {
                                                            const next = { ...p };
                                                            delete next[item.draft_line_id];
                                                            return next;
                                                        });
                                                    }
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.currentTarget.blur();
                                                    }
                                                }}
                                                className="h-7 w-14 px-1 text-center font-mono text-xs font-semibold tabular-nums"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onStepQty(item.draft_line_id, 1);
                                                }}
                                                aria-label={`Increase quantity of ${item.name}`}
                                            >
                                                <Plus className="h-3 w-3" />
                                            </Button>
                                            <div className="w-20 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                                                <div>{formatBdt(item.final_payable_amount ?? item.final_line_amount ?? lineTotal)}</div>
                                                <div className="flex flex-wrap items-center justify-end gap-0.5">
                                                    <span
                                                        className={cn(
                                                            'text-[9px] font-semibold uppercase',
                                                            item.resolved_tier === 'wholesale'
                                                                ? 'text-indigo-600 dark:text-indigo-400'
                                                                : 'text-emerald-600 dark:text-emerald-400',
                                                        )}
                                                    >
                                                        {item.resolved_tier === 'wholesale' ? 'WS' : 'RT'}
                                                    </span>
                                                    {item.is_price_overridden && (
                                                        <span className="rounded bg-amber-500/15 px-1 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                                                            OVR
                                                        </span>
                                                    )}
                                                    {Number(item.line_discount_amount ?? 0) > 0 && (
                                                        <span className="rounded bg-violet-500/15 px-1 text-[9px] font-semibold text-violet-700 dark:text-violet-300">
                                                            -{formatBdt(item.line_discount_amount)}
                                                        </span>
                                                    )}
                                                    {item.tax_classification && item.tax_classification !== 'unresolved' && (
                                                        <span className="rounded bg-blue-500/15 px-1 text-[9px] font-semibold text-blue-700 dark:text-blue-300">
                                                            {item.tax_classification === 'exempt'
                                                                ? 'Exm'
                                                                : item.tax_classification === 'zero_rated'
                                                                    ? '0%'
                                                                    : `${item.tax_inclusion_mode === 'inclusive' ? 'In' : 'Ex'}${Number(item.tax_rate ?? 0)}%`}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {onOpenLineDiscount && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className={cn(
                                                        'h-7 w-7',
                                                        Number(item.line_discount_amount ?? 0) > 0
                                                            ? 'text-violet-600 dark:text-violet-400'
                                                            : 'text-muted-foreground hover:text-violet-600',
                                                    )}
                                                    title="Product discount"
                                                    aria-label={`Discount for ${item.name}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onOpenLineDiscount(item);
                                                    }}
                                                >
                                                    <Percent className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7 text-muted-foreground"
                                                        title="More row actions"
                                                        aria-label={`More actions for ${item.name}`}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <MoreHorizontal className="h-3.5 w-3.5" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                                                    {(hasMultipleUnits || item.allow_decimal) && onOpenUnitModal && (
                                                        <DropdownMenuItem onClick={() => onOpenUnitModal(item)}>
                                                            <Layers className="mr-2 h-3.5 w-3.5" />
                                                            Change Sales Unit ({item.unit_short_name})
                                                        </DropdownMenuItem>
                                                    )}
                                                    {onOpenPriceDetails && (
                                                        <DropdownMenuItem onClick={() => onOpenPriceDetails(item)}>
                                                            <Info className="mr-2 h-3.5 w-3.5" />
                                                            Price &amp; Tax Details
                                                        </DropdownMenuItem>
                                                    )}
                                                    {canOverridePrice && onOpenPriceOverride && (
                                                        <DropdownMenuItem onClick={() => onOpenPriceOverride(item)}>
                                                            <Pencil className="mr-2 h-3.5 w-3.5" />
                                                            Override Price
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            setEditingNoteLineId((curr) => (curr === item.draft_line_id ? null : item.draft_line_id))
                                                        }
                                                    >
                                                        <StickyNote className="mr-2 h-3.5 w-3.5" />
                                                        {item.notes ? 'Edit Line Note' : 'Add Line Note'}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onRemoveLine(item.draft_line_id);
                                                }}
                                                aria-label={`Remove ${item.name}`}
                                                title="Remove item"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>

                                    {(editingNoteLineId === item.draft_line_id || item.notes) && (
                                        <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                                            <Input
                                                value={item.notes ?? ''}
                                                onChange={(e) => onUpdateLineNotes(item.draft_line_id, e.target.value)}
                                                placeholder="Optional line note..."
                                                className="h-7 bg-muted/30 text-[11px]"
                                            />
                                        </div>
                                    )}

                                    {item.validation_status !== 'valid' && item.validation_message && (
                                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-700 dark:text-rose-300">
                                            <span>{item.validation_message}</span>
                                            <div className="flex items-center gap-1.5">
                                                {item.line_requires_approval && canExceedDiscountLimit && onApproveLineDiscount && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-6 px-2 text-[11px]"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onApproveLineDiscount(item);
                                                        }}
                                                    >
                                                        <ShieldCheck className="mr-1 h-3 w-3" /> Approve
                                                    </Button>
                                                )}
                                                {item.validation_status === 'price_changed' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-6 px-2 text-[11px]"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onApplyLatestPrice(item.draft_line_id);
                                                        }}
                                                    >
                                                        <Check className="mr-1 h-3 w-3" /> Apply
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Permanent Checkout Footer: Collapsible Notes & Invoice Discount + UI011 Gradient Summary + Action Buttons */}
            <div data-pos-cart-footer="true" className="shrink-0 space-y-2 border-t bg-card px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setNotesExpanded((v) => !v)}
                            className={cn(
                                'h-7 gap-1 px-2 text-[11px]',
                                draftNotes.trim() !== '' && 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                            )}
                        >
                            <StickyNote className="h-3 w-3" />
                            <span>{draftNotes.trim() !== '' ? 'Note Added' : 'Add Note'}</span>
                            {notesExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </Button>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDiscountExpanded((v) => !v)}
                            className={cn(
                                'h-7 gap-1 px-2 text-[11px]',
                                (invoiceDiscountAmount > 0 || invoiceDiscount.invoice_discount_error) &&
                                    'border-violet-500/50 bg-violet-500/10 text-violet-700 dark:text-violet-300',
                            )}
                        >
                            <Percent className="h-3 w-3" />
                            <span>
                                {invoiceDiscountAmount > 0 ? `Inv. Disc -${formatBdt(invoiceDiscountAmount)}` : 'Inv. Discount'}
                            </span>
                            {discountExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </Button>
                    </div>

                    <div className="flex items-center gap-2 text-[10px]">
                        {editingDraftInvoice && (
                            <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                                {editingDraftInvoice.draft_reference} v{editingDraftInvoice.version}
                            </span>
                        )}
                        {syncStatus === 'saving' && <span className="text-muted-foreground">Saving...</span>}
                        {syncStatus === 'saved' && <span className="text-emerald-600 dark:text-emerald-400">Draft saved</span>}
                    </div>
                </div>

                {notesExpanded && (
                    <div className="flex items-center gap-1.5">
                        <Input
                            value={draftNotes}
                            onChange={(e) => onDraftNotesChange(e.target.value)}
                            placeholder="Optional draft invoice note (preserved across refresh)..."
                            className="h-8 bg-muted/20 text-xs"
                        />
                    </div>
                )}

                {discountExpanded && (
                    <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-2 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                                Additional Invoice Discount
                            </span>
                            <div className="flex items-center gap-1">
                                {(discountPolicy?.invoice_presets ?? [2, 5, 10, 15]).map((pct) => (
                                    <button
                                        key={pct}
                                        type="button"
                                        disabled={cart.length === 0}
                                        onClick={() => {
                                            setInvInputDraft(String(pct));
                                            onApplyInvoiceDiscount({
                                                invoice_discount_type: 'percentage',
                                                invoice_discount_input: String(pct),
                                            });
                                        }}
                                        className={cn(
                                            'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-45',
                                            invoiceDiscount.invoice_discount_type === 'percentage' && Number(invoiceDiscount.invoice_discount_input) === pct
                                                ? 'border-violet-600 bg-violet-600 text-white'
                                                : 'border-border bg-background hover:bg-muted/40',
                                        )}
                                    >
                                        {pct}%
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <select
                                aria-label="Invoice discount type"
                                value={invoiceDiscount.invoice_discount_type === 'none' ? 'fixed' : invoiceDiscount.invoice_discount_type}
                                onChange={(e) => {
                                    const nextType = e.target.value as 'fixed' | 'percentage';
                                    onApplyInvoiceDiscount({ invoice_discount_type: nextType });
                                }}
                                className="h-7 rounded-md border border-input bg-background px-1.5 text-[11px]"
                            >
                                <option value="fixed">৳ BDT</option>
                                <option value="percentage">% Pct</option>
                            </select>
                            <Input
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={cart.length === 0}
                                value={invInputDraft || (invoiceDiscount.invoice_discount_type === 'none' ? '' : invoiceDiscount.invoice_discount_input)}
                                onChange={(e) => setInvInputDraft(e.target.value)}
                                onBlur={() => {
                                    if (invInputDraft !== '') {
                                        const num = Number(invInputDraft || 0);
                                        const typeToUse = invoiceDiscount.invoice_discount_type === 'none' ? 'fixed' : invoiceDiscount.invoice_discount_type;
                                        onApplyInvoiceDiscount({
                                            invoice_discount_type: num > 0 ? typeToUse : 'none',
                                            invoice_discount_input: String(num),
                                        });
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="Amount / %"
                                className="h-7 w-24 bg-background font-mono text-xs"
                            />
                            <select
                                aria-label="Invoice discount reason"
                                value={invoiceDiscount.invoice_discount_reason_id ?? ''}
                                onChange={(e) => {
                                    const id = e.target.value ? Number(e.target.value) : null;
                                    const match = discountReasons.find((r) => r.id === id);
                                    onApplyInvoiceDiscount({
                                        invoice_discount_reason_id: id,
                                        invoice_discount_reason: match?.label ?? '',
                                    });
                                }}
                                className="h-7 flex-1 min-w-[100px] rounded-md border border-input bg-background px-1.5 text-[11px]"
                            >
                                <option value="">Reason...</option>
                                {discountReasons.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.label}
                                    </option>
                                ))}
                            </select>
                            {invoiceDiscount.invoice_discount_type !== 'none' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => {
                                        setInvInputDraft('');
                                        onApplyInvoiceDiscount({
                                            invoice_discount_type: 'none',
                                            invoice_discount_input: '0',
                                            invoice_discount_reason_id: null,
                                            invoice_discount_reason: '',
                                            discount_approval_id: null,
                                        });
                                    }}
                                >
                                    Clear
                                </Button>
                            )}
                        </div>

                        {invoiceDiscount.invoice_discount_error && (
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 px-2 py-1 text-[11px] text-rose-700 dark:text-rose-300">
                                <span>{invoiceDiscount.invoice_discount_error}</span>
                                {invoiceDiscount.invoice_requires_approval && canExceedDiscountLimit && onApproveInvoiceDiscount && (
                                    <Button type="button" size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={onApproveInvoiceDiscount}>
                                        <ShieldCheck className="mr-1 h-3 w-3" /> Approve
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                    <div
                        style={{ background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)' }}
                        className="min-h-[44px] rounded-xl px-2 py-1.5 text-white shadow-xs"
                    >
                        <div className="truncate text-[10px] text-white/80">Product Disc.</div>
                        <div className="font-mono text-xs font-bold tabular-nums">-{formatBdt(totalProductDiscounts)}</div>
                    </div>
                    <div
                        style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)' }}
                        className="min-h-[44px] rounded-xl px-2 py-1.5 text-white shadow-xs"
                    >
                        <div className="truncate text-[10px] text-white/80">Invoice Disc.</div>
                        <div className="font-mono text-xs font-bold tabular-nums">-{formatBdt(invoiceDiscountAmount)}</div>
                    </div>
                    <div
                        style={{ background: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)' }}
                        className="min-h-[44px] cursor-pointer rounded-xl px-2 py-1.5 text-white shadow-xs"
                        onClick={onOpenTaxBreakdown}
                        title="Click for full VAT & Tax breakdown"
                    >
                        <div className="truncate text-[10px] text-white/80">VAT / Tax</div>
                        <div className="font-mono text-xs font-bold tabular-nums">{formatBdt(totalTax)}</div>
                    </div>
                    <div
                        style={{ background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)' }}
                        className="min-h-[44px] rounded-xl px-2 py-1.5 text-white shadow-xs"
                    >
                        <div className="truncate text-[10px] text-white/80">Total Savings</div>
                        <div className="font-mono text-xs font-bold tabular-nums">{formatBdt(totalDiscountSavings)}</div>
                    </div>
                </div>

                <div
                    style={{ background: 'linear-gradient(135deg, #047857 0%, #059669 55%, #10B981 100%)' }}
                    className="min-h-[54px] rounded-xl px-3 py-2 text-white shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-medium text-white/85">
                        <span className="flex items-center gap-1.5">
                            Final Draft Payable
                            <button
                                type="button"
                                onClick={onOpenTaxBreakdown}
                                className="inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] hover:bg-white/25"
                            >
                                <Receipt className="h-3 w-3" /> Tax
                            </button>
                        </span>
                        <span className="font-mono text-[10px] tabular-nums">
                            Gross {formatBdt(subtotal)} · Incl {formatBdt(includedTaxTotal)} · +{formatBdt(additionalTaxTotal)}
                        </span>
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-2">
                        <span className="truncate text-[11px] text-white/85">
                            {hasValidationErrors
                                ? 'Resolve warnings before checkout'
                                : `${cart.length} lines (${totalUnits} units) · ${retailLinesCount} RT · ${wholesaleLinesCount} WS`}
                        </span>
                        <span data-pos-final-payable="true" className="font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
                            {formatBdt(finalPayableTotal)}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-5 gap-1">
                    <Button
                        type="button"
                        variant="outline"
                        className="h-9 gap-1 border-emerald-200 bg-emerald-50/70 px-1.5 text-[11px] text-emerald-700 hover:bg-emerald-100 sm:px-2 sm:text-xs dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                        disabled={cart.length === 0 || hasValidationErrors || savingDraftInvoice}
                        onClick={onSaveDraftInvoice}
                    >
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{savingDraftInvoice ? 'Saving...' : editingDraftInvoice ? 'Update' : 'Save Draft'}</span>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-9 gap-1 px-1.5 text-[11px] sm:px-2 sm:text-xs"
                        disabled={cart.length === 0}
                        onClick={onPreviewInvoice}
                    >
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                        <span>Preview</span>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-9 px-1.5 text-[11px] sm:px-2 sm:text-xs"
                        disabled={cart.length === 0 && draftNotes.trim() === ''}
                        onClick={() => setClearConfirmOpen(true)}
                    >
                        Clear
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-9 gap-1 px-1.5 text-[11px] sm:px-2 sm:text-xs"
                        disabled={cart.length === 0 || holdingSale || !onHoldSale}
                        onClick={onHoldSale}
                        title="Hold current cart (Ctrl+H)"
                    >
                        <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{holdingSale ? '...' : 'Hold'}</span>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={cart.length > 0}
                        className="h-9 gap-1 px-1.5 text-[11px] sm:px-2 sm:text-xs border-amber-500/40 text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
                        onClick={onOpenHeldSales}
                        title={cart.length > 0 ? 'Complete, hold or clear the current sale before resuming another sale.' : 'View & Resume Held Sales (Ctrl+H)'}
                    >
                        <span className="truncate">Held ({heldCount})</span>
                    </Button>
                </div>
                <Button
                    type="button"
                    className="h-10 w-full bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700"
                    disabled={!canCheckout}
                    onClick={onOpenCheckout}
                    title={canCheckout ? 'Open POS Payment & Complete Paid Sale' : 'Add valid items with an active warehouse to checkout'}
                >
                    Checkout ({formatBdt(finalPayableTotal)})
                </Button>
            </div>

            {/* Clear Cart Confirmation Dialog */}
            <Dialog open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Clear Draft Cart?</DialogTitle>
                        <DialogDescription>
                            This will remove all {cart.length} item(s), line notes, draft invoice notes, and the recoverable server draft. The selected customer will be preserved.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setClearConfirmOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                                onClearCart();
                                setClearConfirmOpen(false);
                            }}
                        >
                            Clear Draft Cart
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* In-POS Customer Financial Modal */}
            {selectedCustomer && !selectedCustomer.is_walk_in && (
                <POSCustomerFinancialModal
                    open={financialModalOpen}
                    onOpenChange={setFinancialModalOpen}
                    customerId={String(selectedCustomer.id)}
                />
            )}
        </aside>
    );
}
