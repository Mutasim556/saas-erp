import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import {
    AlertTriangle,
    Barcode,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Grid3X3,
    LayoutGrid,
    List,
    Package,
    Search,
    ShoppingCart,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { PosCartPanel } from '../../components/pos/PosCartPanel';
import { POSCartRepriceDialog } from '../../components/pos/POSCartRepriceDialog';
import { POSDiscountApprovalDialog, type DiscountApprovalTarget } from '../../components/pos/POSDiscountApprovalDialog';
import { PosHeader } from '../../components/pos/PosHeader';
import { PosHeldSalesModal } from '../../components/pos/PosHeldSalesModal';
import { POSLineDiscountDialog } from '../../components/pos/POSLineDiscountDialog';
import { PosPaymentModal, type PosPaymentMethodConfig, type PosReceivingAccountConfig } from '../../components/pos/PosPaymentModal';
import { POSPriceDetailsDialog } from '../../components/pos/POSPriceDetailsDialog';
import { POSPriceOverrideDialog } from '../../components/pos/POSPriceOverrideDialog';
import { POSTaxBreakdownDialog } from '../../components/pos/POSTaxBreakdownDialog';
import { PosProductCard } from '../../components/pos/PosProductCard';
import { PosProductTable } from '../../components/pos/PosProductTable';
import { POSSalesUnitDialog } from '../../components/pos/POSSalesUnitDialog';
import { SalesInvoicePreviewDialog, type PreviewInvoiceData } from '../../components/sales/SalesInvoicePreviewDialog';
import {
    computeLineSubtotal,
    formatBdt,
    getCartLineKey,
    getEffectiveAvailability,
    type PosAvailabilityFilter,
    type PosCartItem,
    type PosCatalogItem,
    type PosCategory,
    type PosCustomer,
    type PosCustomerSummary,
    type PosDiscountPolicySummary,
    type PosDiscountReason,
    type PosPricingMode,
    type PosRepricePreview,
    type PosViewMode,
} from '../../components/pos/PosTypes';
import { usePOSCart } from '../../components/pos/usePOSCart';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';

interface Props {
    business: { id: number; name: string; logo?: string | null };
    shop: { id: number; name: string; code: string } | null;
    warehouse: { id: number; name: string; code: string } | null;
    operator: { id: number; name: string };
    can?: {
        override_price?: boolean;
        override_tier?: boolean;
        view_confidential_cost?: boolean;
        exceed_discount_limit?: boolean;
    };
    discountPolicy?: PosDiscountPolicySummary | null;
    discountReasons?: PosDiscountReason[];
    paymentConfig?: {
        payment_methods: PosPaymentMethodConfig[];
        receiving_accounts: PosReceivingAccountConfig[];
    };
    categories: PosCategory[];
    customers: PosCustomer[];
    selectedCustomerId: string;
    customerSummary: PosCustomerSummary | null;
    catalog: {
        data: PosCatalogItem[];
        total: number;
        current_page: number;
        last_page: number;
        from?: number | null;
        to?: number | null;
    };
    filters: { category_id: string; search: string; pricing_mode?: PosPricingMode };
    editingDraftInvoice?: {
        id: number;
        draft_reference: string;
        version: number;
        customer_id: string;
        pricing_mode: PosPricingMode;
        notes: string;
        invoice_discount_type: string;
        invoice_discount_input: string;
        invoice_discount_amount: string;
        invoice_discount_reason: string;
        items: any[];
        tax_summary_json: any[];
    } | null;
    resumedHeldSale?: any;
}

function playBeep(type: 'success' | 'error') {
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === 'success' ? 'sine' : 'sawtooth';
        osc.frequency.value = type === 'success' ? 880 : 240;
        gain.gain.value = 0.06;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + (type === 'success' ? 0.09 : 0.18));
    } catch {
        // Ignore audio errors
    }
}

export default function PosIndex({
    resumedHeldSale,
    business,
    shop,
    warehouse,
    operator,
    can,
    discountPolicy = null,
    discountReasons = [],
    paymentConfig = { payment_methods: [], receiving_accounts: [] },
    categories = [],
    customers = [],
    selectedCustomerId,
    customerSummary: initialCustomerSummary,
    catalog,
    filters,
    editingDraftInvoice = null,
}: Props) {
    const searchRef = useRef<HTMLInputElement>(null);
    const barcodeRef = useRef<HTMLInputElement>(null);
    const searchDebounceRef = useRef<number | null>(null);

    const [search, setSearch] = useState(filters.search);
    const [barcodeInput, setBarcodeInput] = useState('');
    const [scanFeedback, setScanFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [ambiguousMatches, setAmbiguousMatches] = useState<PosCatalogItem[]>([]);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [scanning, setScanning] = useState(false);

    const [categoryId, setCategoryId] = useState(filters.category_id);
    const [customerId, setCustomerId] = useState(selectedCustomerId);
    const [customerSummary, setCustomerSummary] = useState<PosCustomerSummary | null>(initialCustomerSummary);
    const [pricingMode, setPricingMode] = useState<PosPricingMode>(filters.pricing_mode ?? 'automatic');
    const [viewMode, setViewMode] = useState<PosViewMode>('compact');
    const [availabilityFilter, setAvailabilityFilter] = useState<PosAvailabilityFilter>((filters as any).availability_filter ?? 'all');
    const [availableFirst, setAvailableFirst] = useState<boolean>((filters as any).available_first ?? true);
    const [justAddedKey, setJustAddedKey] = useState<string | null>(null);
    const [priceDetailsTarget, setPriceDetailsTarget] = useState<{
        variantId: number;
        variantUnitId?: number | null;
        quantity: number;
        isOverridden?: boolean;
        overrideReason?: string | null;
        overriddenPrice?: string | null;
    } | null>(null);
    const [overrideTargetLine, setOverrideTargetLine] = useState<PosCartItem | null>(null);
    const [discountTargetLine, setDiscountTargetLine] = useState<PosCartItem | null>(null);
    const [discountApprovalTarget, setDiscountApprovalTarget] = useState<DiscountApprovalTarget | null>(null);
    const [taxBreakdownOpen, setTaxBreakdownOpen] = useState(false);
    const [activeDraftInvoice, setActiveDraftInvoice] = useState<{
        id: number;
        draft_reference: string;
        version: number;
    } | null>(
        editingDraftInvoice
            ? {
                  id: editingDraftInvoice.id,
                  draft_reference: editingDraftInvoice.draft_reference,
                  version: editingDraftInvoice.version,
              }
            : null,
    );
    const [savingDraftInvoice, setSavingDraftInvoice] = useState(false);
    const [previewInvoice, setPreviewInvoice] = useState<PreviewInvoiceData | null>(null);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [holdingSale, setHoldingSale] = useState(false);
    const [heldModalOpen, setHeldModalOpen] = useState(false);
    const [heldCount, setHeldCount] = useState(0);
    const [activeHeldSaleId, setActiveHeldSaleId] = useState<number | null>(resumedHeldSale?.id ?? null);
    const resumedHydratedRef = useRef<number | null>(null);

    useEffect(() => {
        void axios.get('/grocery/pos/held-sales').then((res) => {
            setHeldCount((res.data.held_sales ?? []).length);
        }).catch(() => {});
    }, []);

    const handleHoldSale = async () => {
        if (cart.length === 0 || holdingSale) return;
        setHoldingSale(true);
        try {
            const selectedCust = customers.find((c) => String(c.id) === String(customerId));
            await axios.post('/grocery/pos/held-sales', {
                held_sale_id: activeHeldSaleId,
                warehouse_id: warehouse?.id ?? null,
                customer_id: customerId,
                customer_name: selectedCust?.name ?? 'Walk-in Customer',
                customer_phone: selectedCust?.primary_phone ?? null,
                hold_note: draftNotes || null,
                pricing_mode: pricingMode === 'wholesale' ? 'wholesale' : 'retail',
                items_count: cart.length,
                estimated_total: finalPayableTotal,
                cart_snapshot_json: {
                    items: cart,
                    invoice_discount: invoiceDiscount,
                    draft_notes: draftNotes,
                },
            });
            clearCart();
            setActiveHeldSaleId(null);
            setHeldCount((c) => (activeHeldSaleId ? c : c + 1));
        } catch (err: any) {
            setCartError(err?.response?.data?.message || 'Unable to hold sale.');
        } finally {
            setHoldingSale(false);
        }
    };
    const [repriceReview, setRepriceReview] = useState<{
        open: boolean;
        title: string;
        description: string;
        nextCustomerId: string;
        nextPricingMode: PosPricingMode;
        nextSummary: PosCustomerSummary | null;
        preview: PosRepricePreview | null;
    } | null>(null);
    const [unitModalState, setUnitModalState] = useState<{
        open: boolean;
        item: PosCatalogItem | null;
        editingLineId: string | null;
        initialUnitId: number | null;
        initialQty: number;
    }>({ open: false, item: null, editingLineId: null, initialUnitId: null, initialQty: 1 });
    const [mobileCartOpen, setMobileCartOpen] = useState(false);
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const {
        cart,
        activeLineId,
        setActiveLineId,
        draftNotes,
        setDraftNotes,
        workspaceKey,
        invoiceDiscount,
        draftVersion,
        syncStatus,
        cartError,
        setCartError,
        lastRemoved,
        conflictMessage,
        subtotal,
        totalProductDiscounts,
        subtotalAfterProductDiscounts,
        invoiceDiscountAmount,
        totalDiscountSavings,
        finalBeforeTax,
        includedTaxTotal,
        additionalTaxTotal,
        totalTax,
        netSalesExcludingTax,
        finalPayableTotal,
        taxSummary,
        hasValidationErrors,
        applyLineDiscount,
        applyInvoiceDiscount,
        bindDiscountApproval,
        addItem,
        addItemWithUnitAndQty,
        updateQuantity,
        stepQuantity,
        removeLine,
        undoRemove,
        updateLineNotes,
        changeSalesUnit,
        revalidateForCustomer,
        applyLatestPrice,
        applyLinePriceOverride,
        resetLinePriceOverride,
        applyRepricedItems,
        buildServerItemsPayload,
        reloadLatestDraft,
        clearCart,
        restoreCartSnapshot,
    } = usePOSCart({
        businessId: business.id,
        shopId: shop?.id ?? null,
        warehouseId: warehouse?.id ?? null,
        customerId,
        pricingMode,
        initialDraftInvoice: editingDraftInvoice,
        onCustomerRecovered: (recoveredId) => {
            setCustomerId(recoveredId);
            axios.get(`/grocery/pos/customers/${recoveredId}/summary`).then((r) => setCustomerSummary(r.data)).catch(() => {});
        },
        onPricingModeRecovered: (mode) => {
            setPricingMode(mode);
        },
    });

    useEffect(() => {
        if (resumedHeldSale && resumedHydratedRef.current !== resumedHeldSale.id) {
            resumedHydratedRef.current = resumedHeldSale.id;
            const snap = resumedHeldSale.cart_snapshot_json ?? {};
            const count = restoreCartSnapshot(snap, catalog.data);
            if (count > 0) {
                if (resumedHeldSale.customer_id) {
                    handleCustomerChange(resumedHeldSale.customer_id);
                }
                setActiveHeldSaleId(resumedHeldSale.id);
                setScanFeedback({
                    type: 'success',
                    message: `Resumed ${resumedHeldSale.hold_number || resumedHeldSale.hold_reference || `#${resumedHeldSale.id}`} (${count} item${count === 1 ? '' : 's'}).`,
                });
            }
        }
    }, [resumedHeldSale, catalog.data, restoreCartSnapshot]);

    useEffect(() => {
        setCustomerSummary(initialCustomerSummary);
    }, [initialCustomerSummary]);

    useEffect(() => {
        const onOnline = () => setIsOnline(true);
        const onOffline = () => setIsOnline(false);
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);

        const onKeyDown = (e: KeyboardEvent) => {
            if (paymentModalOpen) {
                return;
            }
            const tag = document.activeElement?.tagName;
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

            if ((e.key === '/' && !isTyping) || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                searchRef.current?.focus();
            } else if (e.key === 'F2') {
                e.preventDefault();
                barcodeRef.current?.focus();
            } else if (e.key === 'Escape') {
                setMobileCartOpen(false);
                setAmbiguousMatches([]);
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            if (searchDebounceRef.current !== null) {
                window.clearTimeout(searchDebounceRef.current);
            }
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [paymentModalOpen]);

    const reloadCatalog = (
        nextSearch: string,
        nextCategory: string,
        nextCustomer: string,
        nextPage = 1,
        nextMode: PosPricingMode = pricingMode,
        nextFilter: PosAvailabilityFilter = availabilityFilter,
        nextAvailableFirst: boolean = availableFirst,
    ) => {
        router.get(
            '/grocery/pos',
            {
                search: nextSearch || undefined,
                category_id: nextCategory !== 'all' ? nextCategory : undefined,
                customer_id: nextCustomer || undefined,
                pricing_mode: nextMode !== 'automatic' ? nextMode : undefined,
                availability_filter: nextFilter !== 'all' ? nextFilter : undefined,
                available_first: nextAvailableFirst ? undefined : '0',
                page: nextPage > 1 ? nextPage : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const handleSearchChange = (nextValue: string) => {
        setSearch(nextValue);

        if (searchDebounceRef.current !== null) {
            window.clearTimeout(searchDebounceRef.current);
        }

        const trimmed = nextValue.trim();
        if (trimmed.length >= 3) {
            searchDebounceRef.current = window.setTimeout(() => {
                reloadCatalog(trimmed, categoryId, customerId, 1);
            }, 250);
        } else if (trimmed.length === 0 && filters.search !== '') {
            searchDebounceRef.current = window.setTimeout(() => {
                reloadCatalog('', categoryId, customerId, 1);
            }, 200);
        }
    };

    const handleAddProduct = (item: PosCatalogItem, scannedBarcode?: string) => {
        const res = addItem(item, scannedBarcode);
        if (res.ok) {
            const key = getCartLineKey(item);
            setJustAddedKey(key);
            window.setTimeout(() => setJustAddedKey((curr) => (curr === key ? null : curr)), 400);
        }
        return res;
    };

    const handleBarcodeScan = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = barcodeInput.trim();
        if (!code || scanning) return;

        setScanning(true);
        try {
            const res = await axios.get('/grocery/pos/scan', {
                params: { barcode: code, customer_id: customerId || undefined, pricing_mode: pricingMode },
            });
            const payload = res.data;

            if (payload.status === 'resolved' && payload.item) {
                const addRes = handleAddProduct(payload.item, code);
                if (addRes.ok) {
                    setScanFeedback({ type: 'success', message: payload.message });
                    if (soundEnabled) playBeep('success');
                } else {
                    setScanFeedback({ type: 'error', message: addRes.error || 'Insufficient stock.' });
                    if (soundEnabled) playBeep('error');
                }
            } else if (payload.status === 'ambiguous' && Array.isArray(payload.matches)) {
                setAmbiguousMatches(payload.matches);
                setScanFeedback({ type: 'error', message: payload.message });
                if (soundEnabled) playBeep('error');
            } else {
                setScanFeedback({ type: 'error', message: payload.message || 'Scan failed.' });
                if (soundEnabled) playBeep('error');
            }
        } catch {
            setScanFeedback({ type: 'error', message: 'Barcode lookup failed. Check connection.' });
            if (soundEnabled) playBeep('error');
        } finally {
            setBarcodeInput('');
            setScanning(false);
            window.setTimeout(() => barcodeRef.current?.focus(), 20);
        }
    };

    const commitContextChange = (
        nextCustomerId: string,
        nextPricingMode: PosPricingMode,
        nextSummary: PosCustomerSummary | null,
    ) => {
        setCustomerId(nextCustomerId);
        setPricingMode(nextPricingMode);
        if (nextSummary) {
            setCustomerSummary(nextSummary);
        } else if (nextCustomerId) {
            axios.get(`/grocery/pos/customers/${nextCustomerId}/summary`).then((r) => setCustomerSummary(r.data)).catch(() => {});
        }
        reloadCatalog(search, categoryId, nextCustomerId, 1, nextPricingMode);
    };

    const handleCustomerChange = async (nextId: string, _added?: PosCustomer, providedSummary?: PosCustomerSummary) => {
        if (cart.length === 0) {
            commitContextChange(nextId, pricingMode, providedSummary ?? null);
            return;
        }

        try {
            const res = await axios.post('/grocery/pos/pricing/preview-reprice', {
                customer_id: nextId ? Number(nextId) : null,
                pricing_mode: pricingMode,
                items: buildServerItemsPayload(cart),
            });
            const preview: PosRepricePreview = res.data;
            if (preview.has_changes) {
                setRepriceReview({
                    open: true,
                    title: 'Customer Change — Cart Price Review',
                    description: 'Changing the customer affects pricing tiers or line eligibility. Review proposed prices before applying.',
                    nextCustomerId: nextId,
                    nextPricingMode: pricingMode,
                    nextSummary: providedSummary ?? null,
                    preview,
                });
                return;
            }
        } catch {
            // Fallback to direct revalidation
        }

        commitContextChange(nextId, pricingMode, providedSummary ?? null);
        await revalidateForCustomer(nextId, pricingMode);
    };

    const handlePricingModeChange = async (nextMode: PosPricingMode) => {
        if (nextMode === pricingMode) return;
        if (cart.length === 0) {
            commitContextChange(customerId, nextMode, customerSummary);
            return;
        }

        try {
            const res = await axios.post('/grocery/pos/pricing/preview-reprice', {
                customer_id: customerId ? Number(customerId) : null,
                pricing_mode: nextMode,
                items: buildServerItemsPayload(cart),
            });
            const preview: PosRepricePreview = res.data;
            if (preview.has_changes) {
                setRepriceReview({
                    open: true,
                    title: `Switch Pricing Mode to ${nextMode.toUpperCase()}`,
                    description: 'Review how switching pricing mode affects each line in your draft cart.',
                    nextCustomerId: customerId,
                    nextPricingMode: nextMode,
                    nextSummary: customerSummary,
                    preview,
                });
                return;
            }
        } catch {
            // Fallback
        }

        commitContextChange(customerId, nextMode, customerSummary);
        await revalidateForCustomer(customerId, nextMode);
    };

    const visibleCatalogItems = (() => {
        const filtered = catalog.data.filter((item) => {
            if (availabilityFilter === 'all') return true;
            const avail = getEffectiveAvailability(item);
            if (availabilityFilter === 'available') return Boolean(warehouse) && avail.canSell;
            if (availabilityFilter === 'out_of_stock') return item.availability_status === 'out_of_stock';
            if (availabilityFilter === 'missing_price') return item.price_status !== 'resolved' || item.resolved_price === null;
            if (availabilityFilter === 'uninitialized') return !item.stock_initialized || item.availability_status === 'not_initialized';
            return true;
        });

        if (!availableFirst) return filtered;
        return [...filtered].sort((a, b) => {
            const aSell = Boolean(warehouse) && getEffectiveAvailability(a).canSell ? 0 : 1;
            const bSell = Boolean(warehouse) && getEffectiveAvailability(b).canSell ? 0 : 1;
            return aSell - bSell;
        });
    })();

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key.toLowerCase() === 'h') {
                e.preventDefault();
                if (cart.length > 0) {
                    void handleHoldSale();
                } else {
                    setHeldModalOpen(true);
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [cart.length, holdingSale]);

    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
            <Head title={`POS — ${business.name}`} />

            <PosHeader
                business={business}
                shop={shop}
                warehouse={warehouse}
                operator={operator}
                isOnline={isOnline}
            />

            {!warehouse && (
                <div className="flex shrink-0 items-center gap-2 border-b bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                        No active selling warehouse is configured for {shop?.name || 'this shop'}. Selling is blocked until a warehouse is assigned.
                    </span>
                </div>
            )}

            {/* 60 / 40 Desktop Split */}
            <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-12">
                {/* Left ~60% — Barcode Scanner, Search, Category Chips, Product Grid/List */}
                <section className="flex min-h-0 min-w-0 flex-col overflow-hidden border-r lg:col-span-7">
                    <div className="shrink-0 space-y-2 border-b bg-card/60 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <form onSubmit={handleBarcodeScan} className="relative w-full sm:w-56">
                                <Barcode className="absolute top-3 left-3 h-4 w-4 text-emerald-600" />
                                <Input
                                    ref={barcodeRef}
                                    value={barcodeInput}
                                    onChange={(e) => setBarcodeInput(e.target.value)}
                                    placeholder="Scan barcode... (F2)"
                                    className="h-11 border-emerald-500/40 bg-emerald-500/5 pr-8 pl-9 font-mono text-xs focus-visible:border-emerald-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => setSoundEnabled((v) => !v)}
                                    title={soundEnabled ? 'Mute scan beep' : 'Enable scan beep'}
                                    aria-label="Toggle scan beep"
                                    className="absolute top-3 right-2.5 text-muted-foreground hover:text-foreground"
                                >
                                    {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                                </button>
                            </form>

                            <div className="relative min-w-[200px] flex-1">
                                <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    ref={searchRef}
                                    value={search}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            if (searchDebounceRef.current !== null) {
                                                window.clearTimeout(searchDebounceRef.current);
                                            }
                                            reloadCatalog(search, categoryId, customerId);
                                        }
                                    }}
                                    placeholder="Search product, Bangla, SKU, brand... (/)"
                                    className="h-11 pr-9 pl-9"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearch('');
                                            reloadCatalog('', categoryId, customerId);
                                        }}
                                        aria-label="Clear search"
                                        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>

                            <Button
                                type="button"
                                className="h-11 bg-emerald-600 px-4 text-white hover:bg-emerald-700"
                                onClick={() => reloadCatalog(search, categoryId, customerId)}
                            >
                                Search
                            </Button>

                            <div className="flex h-11 items-center rounded-lg border bg-background p-1">
                                <Button
                                    type="button"
                                    variant={viewMode === 'comfortable' ? 'secondary' : 'ghost'}
                                    size="icon"
                                    className="h-9 w-9"
                                    onClick={() => setViewMode('comfortable')}
                                    aria-label="Comfortable grid view"
                                    title="Comfortable grid view"
                                >
                                    <LayoutGrid className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant={viewMode === 'compact' ? 'secondary' : 'ghost'}
                                    size="icon"
                                    className="h-9 w-9"
                                    onClick={() => setViewMode('compact')}
                                    aria-label="Compact grid view"
                                    title="Compact grid view"
                                >
                                    <Grid3X3 className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                                    size="icon"
                                    className="h-9 w-9"
                                    onClick={() => setViewMode('list')}
                                    aria-label="Compact list view"
                                    title="Compact list view"
                                >
                                    <List className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-1">
                                {(
                                    [
                                        { id: 'all', label: 'All' },
                                        { id: 'available', label: 'Available for Sale' },
                                        { id: 'out_of_stock', label: 'Out of Stock' },
                                        { id: 'missing_price', label: 'Price Not Configured' },
                                        { id: 'uninitialized', label: 'Stock Not Initialized' },
                                    ] as { id: PosAvailabilityFilter; label: string }[]
                                ).map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => {
                                            setAvailabilityFilter(f.id);
                                            reloadCatalog(search, categoryId, customerId, 1, pricingMode, f.id, availableFirst);
                                        }}
                                        className={cn(
                                            'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
                                            availabilityFilter === f.id
                                                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                                : 'border-border/70 bg-background text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !availableFirst;
                                    setAvailableFirst(next);
                                    reloadCatalog(search, categoryId, customerId, 1, pricingMode, availabilityFilter, next);
                                }}
                                className={cn(
                                    'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
                                    availableFirst
                                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        : 'border-border/70 bg-background text-muted-foreground',
                                )}
                            >
                                {availableFirst ? '✓ Available First' : 'Default Order'}
                            </button>
                        </div>

                        {scanFeedback && (
                            <div
                                className={cn(
                                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium',
                                    scanFeedback.type === 'success'
                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                                )}
                            >
                                <span className="flex items-center gap-2">
                                    {scanFeedback.type === 'success' ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    ) : (
                                        <AlertTriangle className="h-4 w-4 shrink-0" />
                                    )}
                                    {scanFeedback.message}
                                </span>
                                <button type="button" onClick={() => setScanFeedback(null)} aria-label="Dismiss feedback">
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}

                        <div className="erp-scroll-region flex items-center gap-2 overflow-x-auto pb-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setCategoryId('all');
                                    reloadCatalog(search, 'all', customerId);
                                }}
                                className={cn(
                                    'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all motion-reduce:transition-none',
                                    categoryId === 'all'
                                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                                        : 'border-border bg-background text-foreground hover:border-emerald-500/50 hover:bg-muted/50',
                                )}
                            >
                                All Products
                            </button>

                            {categories.map((cat) => {
                                const active = categoryId === String(cat.id);
                                const CategoryIcon = getCategoryIcon(cat.icon);
                                const colorScheme = getCategoryColor(cat.color);
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => {
                                            const next = String(cat.id);
                                            setCategoryId(next);
                                            reloadCatalog(search, next, customerId);
                                        }}
                                        className={cn(
                                            'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all motion-reduce:transition-none',
                                            active
                                                ? cn('ring-1 ring-current shadow-xs', colorScheme.badgeClass)
                                                : 'border-border bg-background text-foreground hover:bg-muted/50',
                                        )}
                                    >
                                        <span className={cn('flex h-5 w-5 items-center justify-center rounded-full', colorScheme.iconClass)}>
                                            <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                                        </span>
                                        <span>{cat.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="erp-scroll-region min-h-0 flex-1 overflow-y-auto p-3.5">
                        {visibleCatalogItems.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 p-8 text-center text-muted-foreground">
                                <Package className="mb-2 h-10 w-10 opacity-45" />
                                <p className="text-sm font-semibold text-foreground">No matching products found</p>
                                <p className="mt-1 text-xs">Try another keyword, SKU, barcode, or reset the category/availability filter.</p>
                            </div>
                        ) : viewMode !== 'list' ? (
                            <div
                                className={cn(
                                    'grid',
                                    viewMode === 'compact'
                                        ? 'gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                                        : 'gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
                                )}
                            >
                                {visibleCatalogItems.map((item) => (
                                    <PosProductCard
                                        key={getCartLineKey(item)}
                                        item={item}
                                        hasWarehouse={Boolean(warehouse)}
                                        density={viewMode}
                                        onAdd={(it) => handleAddProduct(it)}
                                        onOpenUnits={(it) =>
                                            setUnitModalState({
                                                open: true,
                                                item: it,
                                                editingLineId: null,
                                                initialUnitId: it.variant_unit_id ?? null,
                                                initialQty: 1,
                                            })
                                        }
                                        onOpenPriceDetails={(it) =>
                                            setPriceDetailsTarget({
                                                variantId: it.id,
                                                variantUnitId: it.variant_unit_id ?? null,
                                                quantity: 1,
                                            })
                                        }
                                        justAdded={justAddedKey === getCartLineKey(item)}
                                    />
                                ))}
                            </div>
                        ) : (
                            <PosProductTable
                                items={visibleCatalogItems}
                                hasWarehouse={Boolean(warehouse)}
                                onAdd={(it) => handleAddProduct(it)}
                                onOpenPriceDetails={(it) =>
                                    setPriceDetailsTarget({
                                        variantId: it.id,
                                        variantUnitId: it.variant_unit_id ?? null,
                                        quantity: 1,
                                    })
                                }
                            />
                        )}
                    </div>

                    {catalog.last_page > 1 && (
                        <div className="flex shrink-0 items-center justify-between border-t bg-card/60 px-4 py-2 text-xs text-muted-foreground">
                            <span>
                                Page {catalog.current_page} of {catalog.last_page} ({catalog.total} items)
                            </span>
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8"
                                    disabled={catalog.current_page <= 1}
                                    onClick={() => reloadCatalog(search, categoryId, customerId, catalog.current_page - 1)}
                                >
                                    <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Prev
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8"
                                    disabled={catalog.current_page >= catalog.last_page}
                                    onClick={() => reloadCatalog(search, categoryId, customerId, catalog.current_page + 1)}
                                >
                                    Next <ChevronRight className="ml-1 h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </div>
                    )}
                </section>

                {/* Right ~40% — Customer, Financial Summary, Advanced Cart, UI011 Gradient Summary */}
                <PosCartPanel
                    customers={customers}
                    customerId={customerId}
                    customerSummary={customerSummary}
                    onCustomerChange={handleCustomerChange}
                    pricingMode={pricingMode}
                    onPricingModeChange={handlePricingModeChange}
                    canOverrideTier={Boolean(can?.override_tier)}
                    canOverridePrice={Boolean(can?.override_price)}
                    cart={cart}
                    activeLineId={activeLineId}
                    onSelectLine={setActiveLineId}
                    draftNotes={draftNotes}
                    onDraftNotesChange={setDraftNotes}
                    syncStatus={syncStatus}
                    cartError={cartError}
                    onDismissCartError={() => setCartError(null)}
                    lastRemoved={lastRemoved}
                    onUndoRemove={undoRemove}
                    conflictMessage={conflictMessage}
                    onReloadLatestDraft={reloadLatestDraft}
                    subtotal={subtotal}
                    totalProductDiscounts={totalProductDiscounts}
                    subtotalAfterProductDiscounts={subtotalAfterProductDiscounts}
                    invoiceDiscount={invoiceDiscount}
                    invoiceDiscountAmount={invoiceDiscountAmount}
                    totalDiscountSavings={totalDiscountSavings}
                    finalBeforeTax={finalBeforeTax}
                    includedTaxTotal={includedTaxTotal}
                    additionalTaxTotal={additionalTaxTotal}
                    totalTax={totalTax}
                    finalPayableTotal={finalPayableTotal}
                    onOpenTaxBreakdown={() => setTaxBreakdownOpen(true)}
                    holdingSale={holdingSale}
                    onHoldSale={handleHoldSale}
                    heldCount={heldCount}
                    onOpenHeldSales={() => setHeldModalOpen(true)}
                    discountPolicy={discountPolicy}
                    discountReasons={discountReasons}
                    canExceedDiscountLimit={Boolean(can?.exceed_discount_limit)}
                    hasValidationErrors={hasValidationErrors}
                    onStepQty={stepQuantity}
                    onSetQty={updateQuantity}
                    onRemoveLine={removeLine}
                    onUpdateLineNotes={updateLineNotes}
                    onChangeUnit={(lineId, unit) => changeSalesUnit(lineId, unit, customerId)}
                    onOpenUnitModal={(line) =>
                        setUnitModalState({
                            open: true,
                            item: line,
                            editingLineId: line.draft_line_id,
                            initialUnitId: line.variant_unit_id ?? null,
                            initialQty: line.quantity,
                        })
                    }
                    onOpenPriceDetails={(line) =>
                        setPriceDetailsTarget({
                            variantId: line.variant_id,
                            variantUnitId: line.variant_unit_id ?? null,
                            quantity: line.quantity,
                            isOverridden: Boolean(line.is_price_overridden),
                            overrideReason: line.override_reason ?? null,
                            overriddenPrice: line.resolved_price,
                        })
                    }
                    onOpenPriceOverride={(line) => setOverrideTargetLine(line)}
                    onOpenLineDiscount={(line) => setDiscountTargetLine(line)}
                    onApproveLineDiscount={(line) => {
                        const gross = computeLineSubtotal(line.quantity, line.resolved_price);
                        setDiscountApprovalTarget({
                            scope: 'line',
                            title: line.name,
                            grossAmount: gross.toFixed(2),
                            requestedDiscount: `${line.line_discount_input ?? 0} (${line.line_discount_type})`,
                            permittedLimit: `${discountPolicy?.max_cashier_product_pct ?? 5}%`,
                            proposedFinalAmount: Number(line.final_line_amount ?? gross).toFixed(2),
                            draft_line_id: line.draft_line_id,
                            variant_id: line.variant_id,
                            quantity: line.quantity,
                            unit_price: line.resolved_price,
                            final_line_amount: line.final_line_amount,
                            discount_type: (line.line_discount_type === 'fixed' ? 'fixed' : 'percentage'),
                            discount_value: String(line.line_discount_input ?? '0'),
                            discount_amount: String(line.line_discount_amount ?? '0'),
                        });
                    }}
                    onApplyInvoiceDiscount={applyInvoiceDiscount}
                    onApproveInvoiceDiscount={() => {
                        setDiscountApprovalTarget({
                            scope: 'invoice',
                            title: 'Additional Invoice Discount',
                            grossAmount: subtotalAfterProductDiscounts.toFixed(2),
                            requestedDiscount: `${invoiceDiscount.invoice_discount_input} (${invoiceDiscount.invoice_discount_type})`,
                            permittedLimit: `${discountPolicy?.max_cashier_invoice_pct ?? 5}%`,
                            proposedFinalAmount: finalBeforeTax.toFixed(2),
                            customer_id: customerId,
                            eligible_base: subtotalAfterProductDiscounts.toFixed(2),
                            discount_type: invoiceDiscount.invoice_discount_type === 'fixed' ? 'fixed' : 'percentage',
                            discount_value: invoiceDiscount.invoice_discount_input,
                            discount_amount: invoiceDiscount.invoice_discount_amount,
                        });
                    }}
                    onApplyLatestPrice={(lineId) => applyLatestPrice(lineId, customerId, pricingMode)}
                    onClearCart={() => {
                        clearCart();
                        setActiveDraftInvoice(null);
                    }}
                    editingDraftInvoice={activeDraftInvoice}
                    savingDraftInvoice={savingDraftInvoice}
                    onSaveDraftInvoice={async () => {
                        if (cart.length === 0 || hasValidationErrors) return;
                        setSavingDraftInvoice(true);
                        try {
                            const payload = {
                                customer_id: customerId ? Number(customerId) : null,
                                pricing_mode: pricingMode,
                                invoice_discount_type: invoiceDiscount.invoice_discount_type,
                                invoice_discount_input: Number(invoiceDiscount.invoice_discount_input || 0),
                                invoice_discount_reason: invoiceDiscount.invoice_discount_reason || null,
                                discount_approval_id: invoiceDiscount.discount_approval_id,
                                notes: draftNotes || null,
                                items: buildServerItemsPayload(cart),
                            };
                            const res = activeDraftInvoice
                                ? await axios.put(`/grocery/sales-invoices/${activeDraftInvoice.id}`, {
                                      ...payload,
                                      expected_version: activeDraftInvoice.version,
                                  })
                                : await axios.post('/grocery/sales-invoices/from-pos', payload);

                            const saved = res.data?.invoice;
                            if (saved) {
                                setActiveDraftInvoice({
                                    id: saved.id,
                                    draft_reference: saved.draft_reference,
                                    version: saved.version,
                                });
                                setScanFeedback({
                                    type: 'success',
                                    message: res.data?.message || `Draft invoice ${saved.draft_reference} saved.`,
                                });
                            }
                        } catch (err: any) {
                            const msg = err?.response?.data?.message || 'Failed to save draft invoice.';
                            setCartError(msg);
                            setScanFeedback({ type: 'error', message: msg });
                        } finally {
                            setSavingDraftInvoice(false);
                        }
                    }}
                    onPreviewInvoice={() => {
                        if (cart.length === 0) return;
                        setPreviewInvoice({
                            draft_reference: activeDraftInvoice?.draft_reference ?? 'DRAFT-PREVIEW',
                            invoice_number: null,
                            document_status: 'draft',
                            invoice_date: new Date().toISOString().slice(0, 10),
                            pricing_mode: pricingMode,
                            business_name: business.name,
                            shop_name: shop?.name ?? null,
                            cashier_name: operator.name,
                            customer_name: customerSummary?.name ?? 'Walk-in Customer',
                            customer_phone: customers.find((c) => String(c.id) === customerId)?.primary_phone ?? null,
                            gross_subtotal: subtotal.toFixed(2),
                            product_discount_total: totalProductDiscounts.toFixed(2),
                            invoice_discount_amount: invoiceDiscountAmount.toFixed(2),
                            net_sales_excluding_tax: netSalesExcludingTax.toFixed(2),
                            included_tax_total: includedTaxTotal.toFixed(2),
                            additional_tax_total: additionalTaxTotal.toFixed(2),
                            total_tax: totalTax.toFixed(2),
                            final_total: finalPayableTotal.toFixed(2),
                            lines: cart.map((line) => ({
                                draft_line_id: line.draft_line_id,
                                product_name_snapshot: line.name,
                                product_name_bn_snapshot: line.name_bn ?? null,
                                variant_name_snapshot: line.variant_name ?? null,
                                sku_snapshot: line.sku,
                                quantity: String(line.quantity),
                                unit_name_snapshot: line.unit_short_name || line.base_unit_short_name || 'pcs',
                                unit_price: line.resolved_price ?? '0.00',
                                gross_line_amount: computeLineSubtotal(line.quantity, line.resolved_price).toFixed(2),
                                line_discount_amount: String(line.line_discount_amount ?? '0.00'),
                                allocated_invoice_discount: String(line.allocated_invoice_discount ?? '0.00'),
                                net_sales_amount: String(line.net_sales_amount ?? '0.00'),
                                included_tax_amount: String(line.included_tax_amount ?? '0.00'),
                                additional_tax_amount: String(line.additional_tax_amount ?? '0.00'),
                                final_payable_amount: String(line.final_payable_amount ?? line.final_line_amount ?? '0.00'),
                            })),
                        });
                    }}
                    canCheckout={cart.length > 0 && !hasValidationErrors && Boolean(warehouse)}
                    onOpenCheckout={() => setPaymentModalOpen(true)}
                    mobileCartOpen={mobileCartOpen}
                    onCloseMobileCart={() => setMobileCartOpen(false)}
                />
            </div>

            <POSSalesUnitDialog
                open={unitModalState.open}
                onOpenChange={(open) => {
                    setUnitModalState((s) => ({ ...s, open }));
                    if (!open) {
                        window.setTimeout(() => barcodeRef.current?.focus(), 30);
                    }
                }}
                item={unitModalState.item}
                customerId={customerId}
                initialVariantUnitId={unitModalState.initialUnitId}
                initialQuantity={unitModalState.initialQty}
                isEditingExistingLine={Boolean(unitModalState.editingLineId)}
                onConfirm={(unit, qty) => {
                    if (!unitModalState.item) return;
                    if (unitModalState.editingLineId) {
                        changeSalesUnit(unitModalState.editingLineId, unit, customerId).then(() => {
                            updateQuantity(unitModalState.editingLineId!, qty);
                        });
                    } else {
                        addItemWithUnitAndQty(unitModalState.item, unit, qty);
                    }
                }}
            />

            <Dialog open={ambiguousMatches.length > 0} onOpenChange={(o) => !o && setAmbiguousMatches([])}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Select Matching Product / Unit</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2">
                        {ambiguousMatches.map((m) => {
                            const avail = getEffectiveAvailability(m);
                            return (
                                <button
                                    key={getCartLineKey(m)}
                                    type="button"
                                    disabled={!warehouse || !avail.canSell}
                                    onClick={() => {
                                        handleAddProduct(m, barcodeInput);
                                        setAmbiguousMatches([]);
                                        barcodeRef.current?.focus();
                                    }}
                                    className="flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors hover:border-emerald-500 disabled:opacity-60"
                                >
                                    <div>
                                        <div className="text-sm font-semibold">{m.name}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {m.variant_name} · {m.unit_short_name} · {m.sku}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-mono text-sm font-bold text-emerald-600">
                                            {m.resolved_price ? `৳${Number(m.resolved_price).toLocaleString()}` : 'No Price'}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">{avail.label}</div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>

            <POSPriceDetailsDialog
                open={Boolean(priceDetailsTarget)}
                onOpenChange={(open) => {
                    if (!open) setPriceDetailsTarget(null);
                }}
                variantId={priceDetailsTarget?.variantId ?? null}
                variantUnitId={priceDetailsTarget?.variantUnitId}
                quantity={priceDetailsTarget?.quantity ?? 1}
                customerId={customerId}
                pricingMode={pricingMode}
                isOverridden={priceDetailsTarget?.isOverridden}
                overrideReason={priceDetailsTarget?.overrideReason}
                overriddenPrice={priceDetailsTarget?.overriddenPrice}
            />

            <POSPriceOverrideDialog
                open={Boolean(overrideTargetLine)}
                onOpenChange={(open) => {
                    if (!open) setOverrideTargetLine(null);
                }}
                line={overrideTargetLine}
                customerId={customerId}
                pricingMode={pricingMode}
                onApplyOverride={applyLinePriceOverride}
                onResetOverride={resetLinePriceOverride}
            />

            <POSLineDiscountDialog
                open={Boolean(discountTargetLine)}
                onOpenChange={(open) => {
                    if (!open) {
                        setDiscountTargetLine(null);
                        window.setTimeout(() => barcodeRef.current?.focus(), 30);
                    }
                }}
                line={discountTargetLine}
                policy={discountPolicy}
                reasons={discountReasons}
                onApply={applyLineDiscount}
            />

            <POSDiscountApprovalDialog
                open={Boolean(discountApprovalTarget)}
                onOpenChange={(open) => {
                    if (!open) setDiscountApprovalTarget(null);
                }}
                target={discountApprovalTarget}
                draftVersion={draftVersion}
                onApproved={bindDiscountApproval}
            />

            <POSTaxBreakdownDialog
                open={taxBreakdownOpen}
                onOpenChange={setTaxBreakdownOpen}
                cart={cart}
                breakdown={taxSummary}
                netSalesExcludingTax={netSalesExcludingTax}
                includedTaxTotal={includedTaxTotal}
                additionalTaxTotal={additionalTaxTotal}
                totalTax={totalTax}
                finalPayableTotal={finalPayableTotal}
            />

            <POSCartRepriceDialog
                open={Boolean(repriceReview?.open)}
                title={repriceReview?.title ?? 'Cart Price Review'}
                description={repriceReview?.description ?? ''}
                preview={repriceReview?.preview ?? null}
                onApplyProposed={() => {
                    if (!repriceReview?.preview) return;
                    applyRepricedItems(repriceReview.preview.items);
                    commitContextChange(
                        repriceReview.nextCustomerId,
                        repriceReview.nextPricingMode,
                        repriceReview.nextSummary,
                    );
                    setRepriceReview(null);
                }}
                onRetainExisting={() => {
                    if (!repriceReview) return;
                    commitContextChange(
                        repriceReview.nextCustomerId,
                        repriceReview.nextPricingMode,
                        repriceReview.nextSummary,
                    );
                    setRepriceReview(null);
                }}
                onCancelChange={() => setRepriceReview(null)}
            />

            <SalesInvoicePreviewDialog
                open={Boolean(previewInvoice)}
                onOpenChange={(open) => {
                    if (!open) setPreviewInvoice(null);
                }}
                invoice={previewInvoice}
            />

            <PosPaymentModal
                open={paymentModalOpen}
                onOpenChange={setPaymentModalOpen}
                payableTotal={finalPayableTotal}
                invoiceBreakdown={{
                    grossSubtotal: subtotal,
                    productDiscountTotal: totalProductDiscounts,
                    invoiceDiscountAmount: invoiceDiscountAmount,
                    discountedSubtotal: finalBeforeTax,
                    includedTaxTotal,
                    additionalTaxTotal,
                    totalTax,
                    finalPayableTotal,
                    cartLines: cart,
                }}
                customerSummary={customerSummary}
                customers={customers}
                onCustomerChange={(nextId) => handleCustomerChange(nextId)}
                canConfigurePayments={Boolean(can?.override_price || can?.override_tier)}
                paymentMethods={paymentConfig.payment_methods}
                receivingAccounts={paymentConfig.receiving_accounts}
                buildCheckoutPayload={(idempotencyKey, tenders, paymentNotes, settlement) => ({
                    idempotency_key: idempotencyKey,
                    workspace_key: workspaceKey,
                    sale_invoice_id: activeDraftInvoice?.id ?? null,
                    expected_version: activeDraftInvoice?.version ?? null,
                    customer_id: customerId ? Number(customerId) : null,
                    pricing_mode: pricingMode,
                    invoice_discount_type: invoiceDiscount.invoice_discount_type,
                    invoice_discount_input: Number(invoiceDiscount.invoice_discount_input || 0),
                    invoice_discount_reason: invoiceDiscount.invoice_discount_reason || null,
                    discount_approval_id: invoiceDiscount.discount_approval_id,
                    notes: draftNotes || null,
                    payment_notes: paymentNotes || null,
                    items: buildServerItemsPayload(cart),
                    tenders: tenders.map((t) => ({
                        tender_key: t.tender_key,
                        payment_method_id: t.payment_method_id,
                        financial_account_id: t.financial_account_id,
                        tendered_amount: Number(t.tendered_amount || 0),
                        external_reference: t.external_reference || null,
                        is_confirmed: t.is_confirmed,
                    })),
                    settlement,
                })}
                onCheckoutSuccess={(res) => {
                    clearCart();
                    setActiveDraftInvoice(null);
                    const changeAmt = Number(res.payment?.cash_change_amount || 0);
                    const dueAmt = Number(res.invoice?.due_amount || 0);
                    const extra = [
                        changeAmt > 0 ? `Change: ${formatBdt(changeAmt)}` : null,
                        dueAmt > 0 ? `New Due: ${formatBdt(dueAmt)}` : null,
                    ]
                        .filter(Boolean)
                        .join(' · ');
                    setScanFeedback({
                        type: 'success',
                        message: `${res.message || 'Sale completed!'}${extra ? ` · ${extra}` : ''}`,
                    });
                    reloadCatalog(search, categoryId, customerId);
                    if (customerId) {
                        axios
                            .get(`/grocery/pos/customers/${customerId}/summary`)
                            .then((r) => setCustomerSummary(r.data?.summary ?? r.data))
                            .catch(() => {});
                    }
                    if (res.invoice) {
                        setPreviewInvoice({
                            draft_reference: res.invoice.draft_reference,
                            invoice_number: res.invoice.invoice_number,
                            document_status: res.invoice.document_status,
                            invoice_date: String(res.invoice.invoice_date).slice(0, 10),
                            pricing_mode: res.invoice.pricing_mode,
                            business_name: business.name,
                            shop_name: shop?.name ?? null,
                            cashier_name: operator.name,
                            customer_name: customerSummary?.name ?? 'Walk-in Customer',
                            customer_phone: customers.find((c) => String(c.id) === customerId)?.primary_phone ?? null,
                            gross_subtotal: String(res.invoice.gross_subtotal),
                            product_discount_total: String(res.invoice.product_discount_total),
                            invoice_discount_amount: String(res.invoice.invoice_discount_amount),
                            net_sales_excluding_tax: String(res.invoice.net_sales_excluding_tax),
                            included_tax_total: String(res.invoice.included_tax_total),
                            additional_tax_total: String(res.invoice.additional_tax_total),
                            total_tax: String(res.invoice.total_tax),
                            final_total: String(res.invoice.final_total),
                            lines: res.invoice.lines ?? [],
                        });
                    }
                }}
            />

            <div className="shrink-0 border-t bg-card p-3 lg:hidden">
                <Button
                    type="button"
                    className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => setMobileCartOpen(true)}
                >
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    View Cart ({cart.length}) · {formatBdt(finalPayableTotal)}
                </Button>
            </div>
            <PosHeldSalesModal
                open={heldModalOpen}
                onOpenChange={setHeldModalOpen}
                onCountChange={setHeldCount}
                onResume={(held) => {
                    const snap = held?.cart_snapshot_json ?? {};
                    const restoredCount = restoreCartSnapshot(snap, catalog.data);
                    if (restoredCount === 0) {
                        return false;
                    }
                    if (held.customer_id) {
                        handleCustomerChange(held.customer_id);
                    }
                    setActiveHeldSaleId(held.id);
                    setScanFeedback({
                        type: 'success',
                        message: `Resumed ${held.hold_reference} (${restoredCount} item${restoredCount === 1 ? '' : 's'}).`,
                    });
                    return true;
                }}
            />
        </div>
    );
}
