import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowLeftRight,
    Barcode,
    Boxes,
    Building2,
    Calculator,
    CheckCircle2,
    Loader2,
    Plus,
    RefreshCw,
    Save,
    Search,
    Send,
    Trash2,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatBdt, formatQuantity } from '@/lib/formatters';

export interface TransferWarehouseOption {
    id: number;
    name: string;
    code?: string | null;
    type?: string | null;
    status?: string | null;
    is_sellable?: boolean;
    shop_id: number | null;
    shop?: { id: number; name: string } | null;
}

export interface TransferUnitOption {
    id: number;
    unit_id: number;
    numerator: string;
    denominator: string;
    unit?: {
        id: number;
        name: string;
        short_name: string;
        allow_decimal?: boolean;
        decimal_precision?: number;
    } | null;
}

export interface TransferVariantOption {
    id: number;
    sku: string;
    name: string | null;
    track_batches?: boolean;
    track_expiry?: boolean;
    base_unit_id?: number | null;
    base_unit?: {
        id: number;
        name: string;
        short_name: string;
        allow_decimal?: boolean;
        decimal_precision?: number;
    } | null;
    variant_units?: TransferUnitOption[];
    product?: {
        name: string;
        name_bn?: string | null;
        barcode?: string | null;
        category?: { name: string } | null;
        brand?: { name: string } | null;
    };
}

export interface TransferLineItem {
    variant_id: string;
    sales_unit_id: string;
    conversion_numerator: string;
    conversion_denominator: string;
    requested_quantity: string;
    batch_id: string;
    notes: string;
}

export interface StockTransferFormData {
    [key: string]: any;
    source_shop_id: string;
    source_warehouse_id: string;
    destination_shop_id: string;
    destination_warehouse_id: string;
    requested_date: string;
    expected_arrival_date: string;
    transfer_reason: string;
    notes: string;
    submit_now?: boolean;
    items: TransferLineItem[];
}

interface StockLookupEntry {
    loading: boolean;
    error: string | null;
    source_physical: number;
    source_reserved: number;
    source_restricted: number;
    source_saleable: number;
    destination_physical: number;
    destination_saleable: number;
    unit_short_name: string;
    unit_cost: number;
    provisional_total_cost: number;
    cost_status: 'known' | 'partial' | 'unknown' | 'zero_cost';
    batches: { id: number; batch_number: string; lot_number?: string | null; expiry_date?: string | null; remaining_quantity: string }[];
}

interface StockTransferFormProps {
    title: string;
    subtitle: string;
    referenceNumber: string;
    data: StockTransferFormData;
    setData: <K extends keyof StockTransferFormData>(key: K, value: StockTransferFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    warehouses: TransferWarehouseOption[];
    variants: TransferVariantOption[];
    cancelHref: string;
    submitLabel: string;
    onSaveDraft: (e: React.FormEvent) => void;
    onSubmitForApproval?: () => void;
}

function getUnitChoices(variant?: TransferVariantOption) {
    if (!variant) return [];
    const baseShort = variant.base_unit?.short_name || 'pcs';
    const choices = [
        {
            key: 'base',
            sales_unit_id: '',
            label: `${variant.base_unit?.name || baseShort} (${baseShort}) [Base]`,
            shortName: baseShort,
            numerator: '1',
            denominator: '1',
            allowDecimal: variant.base_unit?.allow_decimal ?? true,
        },
    ];
    for (const vu of variant.variant_units || []) {
        if (!vu.unit) continue;
        if (vu.unit.id === variant.base_unit_id && Number(vu.numerator) === Number(vu.denominator)) continue;
        choices.push({
            key: String(vu.unit.id),
            sales_unit_id: String(vu.unit.id),
            label: `${vu.unit.name} (${vu.unit.short_name})`,
            shortName: vu.unit.short_name,
            numerator: vu.numerator || '1',
            denominator: vu.denominator || '1',
            allowDecimal: vu.unit.allow_decimal ?? true,
        });
    }
    return choices;
}

function formatVariantLabel(v: TransferVariantOption) {
    const productName = v.product?.name || '';
    const variantName = v.name && v.name !== productName ? ` — ${v.name}` : '';
    const bn = v.product?.name_bn ? ` (${v.product.name_bn})` : '';
    return `${productName}${variantName}${bn} · ${v.sku}`;
}

export function StockTransferForm({
    title,
    subtitle,
    referenceNumber,
    data,
    setData,
    errors,
    processing,
    warehouses,
    variants,
    cancelHref,
    submitLabel,
    onSaveDraft,
    onSubmitForApproval,
}: StockTransferFormProps) {
    const [productSearch, setProductSearch] = useState('');
    const [barcodeInput, setBarcodeInput] = useState('');
    const [stockMap, setStockMap] = useState<Record<string, StockLookupEntry>>({});
    const abortRefs = useRef<Record<string, AbortController>>({});

    const sourceWarehouse = warehouses.find((w) => String(w.id) === data.source_warehouse_id);
    const destWarehouse = warehouses.find((w) => String(w.id) === data.destination_warehouse_id);
    const hasMultipleWarehouses = warehouses.length >= 2;
    const sameWarehouseSelected =
        Boolean(data.source_warehouse_id) && data.source_warehouse_id === data.destination_warehouse_id;

    const filteredVariants = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        if (!q) return variants;
        return variants.filter(
            (v) =>
                v.sku.toLowerCase().includes(q) ||
                (v.product?.name ?? '').toLowerCase().includes(q) ||
                (v.product?.name_bn ?? '').toLowerCase().includes(q) ||
                (v.product?.barcode ?? '').toLowerCase().includes(q) ||
                (v.product?.category?.name ?? '').toLowerCase().includes(q) ||
                (v.product?.brand?.name ?? '').toLowerCase().includes(q),
        );
    }, [variants, productSearch]);

    const computeLineBaseQty = useCallback((item: TransferLineItem) => {
        const req = Number(item.requested_quantity);
        const num = Number(item.conversion_numerator || 1);
        const den = Number(item.conversion_denominator || 1);
        if (!Number.isFinite(req) || req <= 0 || !Number.isFinite(num) || !Number.isFinite(den) || den <= 0) {
            return 0;
        }
        return (req * num) / den;
    }, []);

    const fetchStockForLine = useCallback(
        (variantId: string, baseQty: number) => {
            if (!data.source_warehouse_id || !variantId) return;
            const safeBase = baseQty > 0 ? baseQty : 1;
            const key = `${data.source_warehouse_id}_${data.destination_warehouse_id || 'none'}_${variantId}_${safeBase.toFixed(6)}`;
            if (stockMap[key] && !stockMap[key].error) return;

            abortRefs.current[key]?.abort();
            const controller = new AbortController();
            abortRefs.current[key] = controller;

            setStockMap((prev) => ({
                ...prev,
                [key]: {
                    loading: true,
                    error: null,
                    source_physical: 0,
                    source_reserved: 0,
                    source_restricted: 0,
                    source_saleable: 0,
                    destination_physical: 0,
                    destination_saleable: 0,
                    unit_short_name: 'pcs',
                    unit_cost: 0,
                    provisional_total_cost: 0,
                    cost_status: 'unknown',
                    batches: [],
                },
            }));

            const params = new URLSearchParams({
                source_warehouse_id: data.source_warehouse_id,
                variant_id: variantId,
                base_quantity: String(safeBase),
            });
            if (data.destination_warehouse_id && data.destination_warehouse_id !== data.source_warehouse_id) {
                params.set('destination_warehouse_id', data.destination_warehouse_id);
            }

            fetch(`/grocery/stock-transfers/lookup-stock?${params.toString()}`, {
                signal: controller.signal,
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            })
                .then(async (res) => {
                    if (!res.ok) {
                        const errBody = await res.json().catch(() => null);
                        throw new Error(errBody?.message || `HTTP ${res.status}`);
                    }
                    return res.json();
                })
                .then((res) => {
                    setStockMap((prev) => ({
                        ...prev,
                        [key]: {
                            loading: false,
                            error: null,
                            source_physical: Number(res.source_physical ?? 0),
                            source_reserved: Number(res.source_reserved ?? 0),
                            source_restricted: Number(res.source_restricted ?? 0),
                            source_saleable: Number(res.source_saleable ?? 0),
                            destination_physical: Number(res.destination_physical ?? 0),
                            destination_saleable: Number(res.destination_saleable ?? 0),
                            unit_short_name: res.unit_short_name || 'pcs',
                            unit_cost: Number(res.unit_cost ?? 0),
                            provisional_total_cost: Number(res.provisional_total_cost ?? 0),
                            cost_status: res.cost_status || 'unknown',
                            batches: Array.isArray(res.batches) ? res.batches : [],
                        },
                    }));
                })
                .catch((err) => {
                    if (err?.name === 'AbortError') return;
                    setStockMap((prev) => ({
                        ...prev,
                        [key]: {
                            loading: false,
                            error: err?.message || 'Unable to load source stock',
                            source_physical: 0,
                            source_reserved: 0,
                            source_restricted: 0,
                            source_saleable: 0,
                            destination_physical: 0,
                            destination_saleable: 0,
                            unit_short_name: 'pcs',
                            unit_cost: 0,
                            provisional_total_cost: 0,
                            cost_status: 'unknown',
                            batches: [],
                        },
                    }));
                });
        },
        [data.source_warehouse_id, data.destination_warehouse_id, stockMap],
    );

    useEffect(() => {
        if (!data.source_warehouse_id) return;
        const timer = setTimeout(() => {
            data.items.forEach((item) => {
                if (item.variant_id) {
                    fetchStockForLine(item.variant_id, computeLineBaseQty(item));
                }
            });
        }, 120);
        return () => clearTimeout(timer);
    }, [data.source_warehouse_id, data.destination_warehouse_id, data.items, computeLineBaseQty, fetchStockForLine]);

    const getLineLookup = (item: TransferLineItem): StockLookupEntry | undefined => {
        if (!data.source_warehouse_id || !item.variant_id) return undefined;
        const safeBase = computeLineBaseQty(item) || 1;
        const key = `${data.source_warehouse_id}_${data.destination_warehouse_id || 'none'}_${item.variant_id}_${safeBase.toFixed(6)}`;
        return stockMap[key];
    };

    const addEmptyLine = () => {
        setData('items', [
            ...data.items,
            {
                variant_id: '',
                sales_unit_id: '',
                conversion_numerator: '1',
                conversion_denominator: '1',
                requested_quantity: '1',
                batch_id: '',
                notes: '',
            },
        ]);
    };

    const removeLine = (index: number) => {
        if (data.items.length <= 1) return;
        setData(
            'items',
            data.items.filter((_, idx) => idx !== index),
        );
    };

    const updateLine = (index: number, patch: Partial<TransferLineItem>) => {
        const next = [...data.items];
        next[index] = { ...next[index], ...patch };
        setData('items', next);
    };

    const handleBarcodeScan = () => {
        const code = barcodeInput.trim().toLowerCase();
        if (!code) return;
        const matched = variants.find(
            (v) => v.sku.toLowerCase() === code || (v.product?.barcode ?? '').toLowerCase() === code,
        );
        if (!matched) return;
        const existingIdx = data.items.findIndex((it) => it.variant_id === String(matched.id));
        if (existingIdx >= 0) {
            const currentQty = Number(data.items[existingIdx].requested_quantity || 0);
            updateLine(existingIdx, { requested_quantity: String(currentQty + 1) });
        } else {
            const emptyIdx = data.items.findIndex((it) => !it.variant_id);
            const newItem: TransferLineItem = {
                variant_id: String(matched.id),
                sales_unit_id: '',
                conversion_numerator: '1',
                conversion_denominator: '1',
                requested_quantity: '1',
                batch_id: '',
                notes: '',
            };
            if (emptyIdx >= 0) {
                updateLine(emptyIdx, newItem);
            } else {
                setData('items', [...data.items, newItem]);
            }
        }
        setBarcodeInput('');
    };

    // Cumulative variant demand validation
    const cumulativeByVariant = useMemo(() => {
        const map: Record<string, number> = {};
        data.items.forEach((it) => {
            if (!it.variant_id) return;
            map[it.variant_id] = (map[it.variant_id] || 0) + computeLineBaseQty(it);
        });
        return map;
    }, [data.items, computeLineBaseQty]);

    const summary = useMemo(() => {
        let validLines = 0;
        let insufficientLines = 0;
        let knownValue = 0;
        let unknownCostLines = 0;
        const uniqueVariants = new Set<string>();

        data.items.forEach((it) => {
            if (!it.variant_id) return;
            uniqueVariants.add(it.variant_id);
            const baseQty = computeLineBaseQty(it);
            const lookup = getLineLookup(it);
            const totalNeeded = cumulativeByVariant[it.variant_id] || 0;

            if (baseQty > 0 && lookup && !lookup.loading && !lookup.error) {
                if (totalNeeded > lookup.source_saleable) {
                    insufficientLines += 1;
                } else {
                    validLines += 1;
                }
                if (lookup.cost_status === 'unknown') {
                    unknownCostLines += 1;
                } else {
                    knownValue += lookup.provisional_total_cost;
                    if (lookup.cost_status === 'partial') unknownCostLines += 1;
                }
            }
        });

        const dateError =
            data.expected_arrival_date && data.requested_date && data.expected_arrival_date < data.requested_date
                ? 'Expected arrival cannot be earlier than requested date.'
                : null;

        const blockingReason = !data.source_warehouse_id
            ? 'Select a source warehouse.'
            : !data.destination_warehouse_id
              ? 'Select a destination warehouse.'
              : sameWarehouseSelected
                ? 'Source and destination warehouses must be different.'
                : dateError
                  ? dateError
                  : uniqueVariants.size === 0
                    ? 'Add at least one product line.'
                    : insufficientLines > 0
                      ? `${insufficientLines} line(s) exceed available source stock.`
                      : null;

        return {
            uniqueVariants: uniqueVariants.size,
            validLines,
            insufficientLines,
            knownValue,
            unknownCostLines,
            dateError,
            blockingReason,
        };
    }, [data, cumulativeByVariant, sameWarehouseSelected, computeLineBaseQty, stockMap]);

    return (
        <form onSubmit={onSaveDraft} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
            <PageHeader
                title={title}
                description={subtitle}
                icon={ArrowLeftRight}
                accent="indigo"
                meta={
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-xs">{referenceNumber}</Badge>
                        <Badge variant="outline" className="text-xs">Non-Posting Draft</Badge>
                    </div>
                }
            />

            {!hasMultipleWarehouses && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
                    <div className="flex items-center gap-2.5">
                        <AlertTriangle className="h-5 w-5 shrink-0" />
                        <div>
                            <div className="font-semibold">At least two authorized warehouses are required for a stock transfer</div>
                            <div className="text-xs opacity-90">Create or activate another inventory-bearing warehouse before transferring stock.</div>
                        </div>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                        <Link href="/businesses/warehouses">Manage Warehouses</Link>
                    </Button>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Main Workspace (70-75%) */}
                <div className="space-y-6 lg:col-span-8">
                    {/* Source & Destination Cards */}
                    <div className="grid items-stretch gap-4 md:grid-cols-11">
                        <div className="rounded-xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-background to-background p-4 md:col-span-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                                    <WarehouseIcon className="h-3.5 w-3.5" /> Source Warehouse
                                </span>
                                {sourceWarehouse && (
                                    <Badge variant="outline" className="border-indigo-500/40 text-[10px]">
                                        {sourceWarehouse.status === 'inactive' ? 'Inactive' : 'Dispatch Eligible'}
                                    </Badge>
                                )}
                            </div>
                            <Select
                                value={data.source_warehouse_id}
                                onValueChange={(v) => {
                                    const wh = warehouses.find((w) => String(w.id) === v);
                                    setData('source_warehouse_id', v);
                                    setData('source_shop_id', wh?.shop_id ? String(wh.shop_id) : '');
                                }}
                            >
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Select source warehouse" /></SelectTrigger>
                                <SelectContent>
                                    {warehouses.map((w) => (
                                        <SelectItem key={w.id} value={String(w.id)}>
                                            {w.name} {w.code ? `(${w.code})` : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.source_warehouse_id} />
                            {sourceWarehouse && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                                    <span className="inline-flex items-center gap-1">
                                        <Building2 className="h-3 w-3" />
                                        {sourceWarehouse.shop?.name || 'Independent Warehouse'}
                                    </span>
                                    {sourceWarehouse.type && (
                                        <span>· {sourceWarehouse.type.replace(/_/g, ' ')}</span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-center md:col-span-1">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full border bg-muted/40 text-indigo-600 dark:text-indigo-400">
                                <ArrowLeftRight className="h-4 w-4" />
                            </div>
                        </div>

                        <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-background to-background p-4 md:col-span-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                                    <WarehouseIcon className="h-3.5 w-3.5" /> Destination Warehouse
                                </span>
                                {destWarehouse && (
                                    <Badge variant="outline" className="border-emerald-500/40 text-[10px]">
                                        {destWarehouse.status === 'inactive' ? 'Inactive' : 'Receiving Eligible'}
                                    </Badge>
                                )}
                            </div>
                            <Select
                                value={data.destination_warehouse_id}
                                onValueChange={(v) => {
                                    const wh = warehouses.find((w) => String(w.id) === v);
                                    setData('destination_warehouse_id', v);
                                    setData('destination_shop_id', wh?.shop_id ? String(wh.shop_id) : '');
                                }}
                            >
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Select destination warehouse" /></SelectTrigger>
                                <SelectContent>
                                    {warehouses.map((w) => (
                                        <SelectItem key={w.id} value={String(w.id)} disabled={String(w.id) === data.source_warehouse_id}>
                                            {w.name} {w.code ? `(${w.code})` : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.destination_warehouse_id} />
                            {sameWarehouseSelected && (
                                <p className="mt-1.5 text-xs text-destructive">Source and destination warehouses cannot be identical.</p>
                            )}
                            {destWarehouse && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                                    <span className="inline-flex items-center gap-1">
                                        <Building2 className="h-3 w-3" />
                                        {destWarehouse.shop?.name || 'Independent Warehouse'}
                                    </span>
                                    {destWarehouse.type && (
                                        <span>· {destWarehouse.type.replace(/_/g, ' ')}</span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Schedule & Reason */}
                    <ErpSectionCard title="Schedule & Reason" description="Dates, transfer reason, and internal notes." icon={Boxes} accent="indigo">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1">
                                <Label className="text-xs">Requested Date *</Label>
                                <Input type="date" value={data.requested_date} onChange={(e) => setData('requested_date', e.target.value)} required />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Expected Arrival</Label>
                                <Input type="date" value={data.expected_arrival_date} onChange={(e) => setData('expected_arrival_date', e.target.value)} />
                                {summary.dateError && <p className="text-xs text-destructive">{summary.dateError}</p>}
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Transfer Reason</Label>
                                <Input placeholder="e.g. Branch replenishment" value={data.transfer_reason} onChange={(e) => setData('transfer_reason', e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Notes</Label>
                                <Input placeholder="Optional custody note" value={data.notes} onChange={(e) => setData('notes', e.target.value)} />
                            </div>
                        </div>
                    </ErpSectionCard>

                    {/* Product Lines */}
                    <ErpSectionCard
                        title={`Transfer Products (${data.items.length})`}
                        description="Select products, transfer units, and quantities. Availability loads automatically."
                        icon={ArrowLeftRight}
                        accent="indigo"
                        actions={
                            <Button type="button" size="sm" variant="outline" onClick={addEmptyLine}>
                                <Plus className="mr-1 h-3.5 w-3.5" /> Add Product
                            </Button>
                        }
                    >
                        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-2.5">
                            <div className="relative min-w-[180px] flex-1">
                                <Barcode className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    className="h-8 bg-background pl-8 text-xs"
                                    placeholder="Scan barcode or SKU and press Enter..."
                                    value={barcodeInput}
                                    onChange={(e) => setBarcodeInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleBarcodeScan();
                                        }
                                    }}
                                />
                            </div>
                            <div className="relative min-w-[180px] flex-1">
                                <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    className="h-8 bg-background pl-8 text-xs"
                                    placeholder="Filter catalog by name, Bangla, SKU..."
                                    value={productSearch}
                                    onChange={(e) => setProductSearch(e.target.value)}
                                />
                            </div>
                        </div>
                        {errors.items && <p className="mb-3 text-xs font-medium text-destructive">{errors.items}</p>}
                        <div className="space-y-3">
                            {data.items.map((item, idx) => {
                                const variant = variants.find((v) => String(v.id) === item.variant_id);
                                const unitChoices = getUnitChoices(variant);
                                const selectedUnitKey = item.sales_unit_id || 'base';
                                const selectedUnit = unitChoices.find((u) => u.key === selectedUnitKey) || unitChoices[0];
                                const baseQty = computeLineBaseQty(item);
                                const lookup = getLineLookup(item);
                                const totalVariantDemand = item.variant_id ? cumulativeByVariant[item.variant_id] || 0 : 0;
                                const isInsufficient =
                                    Boolean(lookup && !lookup.loading && !lookup.error) &&
                                    totalVariantDemand > (lookup?.source_saleable ?? 0);
                                const projectedSource = lookup ? Math.max(0, lookup.source_saleable - totalVariantDemand) : 0;
                                const projectedDest = lookup ? lookup.destination_physical + totalVariantDemand : 0;

                                return (
                                    <div key={idx} className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3.5">
                                        <div className="grid gap-3 sm:grid-cols-12">
                                            <div className="space-y-1 sm:col-span-5">
                                                <Label className="text-xs">Product / Variant *</Label>
                                                <Select
                                                    value={item.variant_id}
                                                    onValueChange={(v) => {
                                                        updateLine(idx, {
                                                            variant_id: v,
                                                            sales_unit_id: '',
                                                            conversion_numerator: '1',
                                                            conversion_denominator: '1',
                                                            batch_id: '',
                                                        });
                                                    }}
                                                >
                                                    <SelectTrigger className="h-9 bg-background text-xs">
                                                        <SelectValue placeholder="Select product or scan SKU" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {filteredVariants.map((v) => (
                                                            <SelectItem key={v.id} value={String(v.id)}>
                                                                {formatVariantLabel(v)}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-1 sm:col-span-3">
                                                <Label className="text-xs">Transfer Unit</Label>
                                                <Select
                                                    value={selectedUnitKey}
                                                    disabled={!variant}
                                                    onValueChange={(uKey) => {
                                                        const choice = unitChoices.find((c) => c.key === uKey);
                                                        if (!choice) return;
                                                        updateLine(idx, {
                                                            sales_unit_id: choice.sales_unit_id,
                                                            conversion_numerator: choice.numerator,
                                                            conversion_denominator: choice.denominator,
                                                        });
                                                    }}
                                                >
                                                    <SelectTrigger className="h-9 bg-background text-xs">
                                                        <SelectValue placeholder="Unit" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {unitChoices.map((u) => (
                                                            <SelectItem key={u.key} value={u.key}>
                                                                {u.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-1 sm:col-span-2">
                                                <Label className="text-xs">Qty ({selectedUnit?.shortName || 'unit'}) *</Label>
                                                <Input
                                                    type="number"
                                                    step={selectedUnit?.allowDecimal === false ? '1' : '0.001'}
                                                    min="0.001"
                                                    className="h-9 bg-background text-xs"
                                                    value={item.requested_quantity}
                                                    onChange={(e) => updateLine(idx, { requested_quantity: e.target.value })}
                                                    required
                                                />
                                            </div>

                                            <div className="space-y-1 sm:col-span-1">
                                                <Label className="text-xs">Base</Label>
                                                <div className="flex h-9 items-center rounded-md border bg-muted/40 px-2 font-mono text-xs">
                                                    {variant ? formatQuantity(baseQty, variant.base_unit?.short_name) : '—'}
                                                </div>
                                            </div>

                                            <div className="flex items-end justify-end sm:col-span-1">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-9 w-9 text-destructive"
                                                    disabled={data.items.length <= 1}
                                                    onClick={() => removeLine(idx)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>

                                        {/* Availability, Destination, Valuation & Batch Strip */}
                                        {item.variant_id && (
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {lookup?.loading ? (
                                                        <Badge variant="outline" className="gap-1">
                                                            <Loader2 className="h-3 w-3 animate-spin" /> Checking source stock...
                                                        </Badge>
                                                    ) : lookup?.error ? (
                                                        <Badge variant="destructive" className="gap-1">
                                                            <AlertTriangle className="h-3 w-3" /> {lookup.error}
                                                            <button
                                                                type="button"
                                                                className="ml-1 underline"
                                                                onClick={() => fetchStockForLine(item.variant_id, baseQty)}
                                                            >
                                                                <RefreshCw className="inline h-3 w-3" /> Retry
                                                            </button>
                                                        </Badge>
                                                    ) : lookup ? (
                                                        <>
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    isInsufficient
                                                                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                                                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                                }
                                                            >
                                                                Source Avail: {formatQuantity(lookup.source_saleable, lookup.unit_short_name)}
                                                            </Badge>
                                                            <span className="text-muted-foreground">
                                                                Proj. Source: <strong className="text-foreground">{formatQuantity(projectedSource, lookup.unit_short_name)}</strong>
                                                            </span>
                                                            {data.destination_warehouse_id && !sameWarehouseSelected && (
                                                                <span className="text-muted-foreground">
                                                                    · Dest: <strong className="text-foreground">{formatQuantity(lookup.destination_physical, lookup.unit_short_name)}</strong>
                                                                    {' → '}
                                                                    <strong className="text-emerald-600 dark:text-emerald-400">{formatQuantity(projectedDest, lookup.unit_short_name)}</strong>
                                                                </span>
                                                            )}
                                                        </>
                                                    ) : null}
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {lookup && !lookup.loading && !lookup.error && (
                                                        lookup.cost_status === 'unknown' ? (
                                                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                                                Unknown Acquisition Cost
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="secondary" className="font-mono">
                                                                Prov. Value: {formatBdt(lookup.provisional_total_cost)}
                                                                {lookup.cost_status === 'partial' ? ' (Partial)' : ''}
                                                            </Badge>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {variant?.track_batches && lookup && lookup.batches.length > 0 && (
                                            <div className="flex items-center gap-2 pt-1">
                                                <Label className="text-xs text-muted-foreground">FEFO Batch:</Label>
                                                <Select value={item.batch_id || 'auto'} onValueChange={(v) => updateLine(idx, { batch_id: v === 'auto' ? '' : v })}>
                                                    <SelectTrigger className="h-7 w-72 bg-background text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="auto">Auto FEFO Allocation</SelectItem>
                                                        {lookup.batches.map((b) => (
                                                            <SelectItem key={b.id} value={String(b.id)}>
                                                                {b.batch_number} {b.expiry_date ? `(Exp: ${b.expiry_date})` : ''} — {formatQuantity(b.remaining_quantity, lookup.unit_short_name)}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </ErpSectionCard>
                </div>

                {/* Sticky Summary Workspace (~28%) */}
                <aside className="lg:col-span-4">
                    <div className="lg:sticky lg:top-6">
                        <ErpSectionCard title="Transfer Summary" description="Provisional until dispatch posting" icon={Calculator} accent="emerald">
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between gap-2">
                                    <span className="text-muted-foreground">Route</span>
                                    <span className="text-right text-xs font-medium">
                                        {sourceWarehouse?.name || '—'} → {destWarehouse?.name || '—'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Product Lines</span>
                                    <span className="font-mono font-medium">{data.items.length}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Unique Variants</span>
                                    <span className="font-mono font-medium">{summary.uniqueVariants}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Valid Lines</span>
                                    <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{summary.validLines}</span>
                                </div>
                                {summary.insufficientLines > 0 && (
                                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                                        <span>Insufficient Stock Lines</span>
                                        <span className="font-mono font-semibold">{summary.insufficientLines}</span>
                                    </div>
                                )}
                                {summary.unknownCostLines > 0 && (
                                    <div className="flex justify-between text-amber-600 dark:text-amber-400">
                                        <span>Unknown-Cost Lines</span>
                                        <span className="font-mono font-semibold">{summary.unknownCostLines}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t pt-3">
                                    <span className="font-semibold">Provisional Carrying Value</span>
                                    <span className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                                        {summary.unknownCostLines > 0 && summary.knownValue === 0 ? 'Unknown Cost' : formatBdt(summary.knownValue)}
                                    </span>
                                </div>
                                <div className="rounded-lg border bg-muted/30 p-2.5 text-xs">
                                    {summary.blockingReason ? (
                                        <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                            {summary.blockingReason}
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                            Ready to save or submit for approval.
                                        </span>
                                    )}
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                </aside>
            </div>

            {/* Permanent Action Footer */}
            <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-muted-foreground">
                        {summary.blockingReason ? (
                            <span className="text-amber-600 dark:text-amber-400">{summary.blockingReason}</span>
                        ) : (
                            <span>Non-posting request — stock remains unchanged until G068 dispatch.</span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" type="button" asChild>
                            <Link href={cancelHref}>
                                <ArrowLeft className="mr-1.5 h-4 w-4" /> Cancel
                            </Link>
                        </Button>
                        <Button type="submit" size="sm" variant="outline" disabled={processing || Boolean(summary.blockingReason)}>
                            <Save className="mr-1.5 h-4 w-4" /> {processing ? 'Saving...' : submitLabel}
                        </Button>
                        {onSubmitForApproval && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={processing || Boolean(summary.blockingReason)}
                                onClick={onSubmitForApproval}
                            >
                                <Send className="mr-1.5 h-4 w-4" /> Submit for Approval
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </form>
    );
}
