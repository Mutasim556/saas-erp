import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    Calculator,
    CheckCircle2,
    ClipboardList,
    EyeOff,
    Layers,
    Lock,
    Save,
    Search,
    ShieldCheck,
    Users,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface WarehouseOption {
    id: number;
    name: string;
    code?: string | null;
    type?: string | null;
    status?: string | null;
    shop_id: number | null;
    shop?: { id: number; name: string } | null;
    stocked_variants_count?: number;
    active_batches_count?: number;
}

interface VariantOption {
    id: number;
    sku: string;
    name: string | null;
    track_batches?: boolean;
    product?: { id: number; name: string; name_bn?: string | null; category_id?: number | null; brand_id?: number | null };
    base_unit?: { short_name: string } | null;
}

interface Props {
    nextNumber: string;
    warehouses: WarehouseOption[];
    categories: { id: number; name: string }[];
    brands: { id: number; name: string }[];
    employees: { id: number; name: string; email: string }[];
    variants: VariantOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Physical Stock Counts', href: '/grocery/stock-counts' },
    { title: 'New Stock Count', href: '/grocery/stock-counts/create' },
];

const COUNT_METHODS = [
    { key: 'full_warehouse', label: 'Full Warehouse', desc: 'Count all eligible stocked inventory in the selected warehouse.' },
    { key: 'cycle_count', label: 'Cycle Count', desc: 'Count a targeted subset of items without halting warehouse operations.' },
    { key: 'category', label: 'Category-wise', desc: 'Count all products belonging to selected product categories.' },
    { key: 'brand', label: 'Brand-wise', desc: 'Count all products belonging to selected brands.' },
    { key: 'selected_products', label: 'Selected Products', desc: 'Manually pick specific SKUs and variants to verify.' },
    { key: 'batch_wise', label: 'Batch-wise', desc: 'Verify batch-tracked inventory and expiry lots independently.' },
];

export default function StockCountCreate({ nextNumber, warehouses, categories, brands, employees, variants }: Props) {
    const [variantSearch, setVariantSearch] = useState('');
    const { data, setData, post, processing, errors } = useForm({
        title: '',
        warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        shop_id: warehouses[0]?.shop_id ? String(warehouses[0].shop_id) : '',
        count_method: 'full_warehouse',
        movement_policy: 'movement_aware',
        is_blind: false as boolean,
        scheduled_date: new Date().toISOString().slice(0, 10),
        notes: '',
        variant_ids: [] as number[],
        category_ids: [] as number[],
        brand_ids: [] as number[],
    });

    const selectedWarehouse = warehouses.find((w) => String(w.id) === data.warehouse_id);

    const filteredVariants = useMemo(() => {
        const q = variantSearch.trim().toLowerCase();
        const baseList = data.count_method === 'batch_wise' ? variants.filter((v) => v.track_batches) : variants;
        if (!q) return baseList.slice(0, 60);
        return baseList
            .filter(
                (v) =>
                    v.sku.toLowerCase().includes(q) ||
                    (v.product?.name ?? '').toLowerCase().includes(q) ||
                    (v.product?.name_bn ?? '').toLowerCase().includes(q),
            )
            .slice(0, 60);
    }, [variants, variantSearch, data.count_method]);

    const toggleId = (field: 'variant_ids' | 'category_ids' | 'brand_ids', id: number) => {
        const list = data[field];
        setData(field, list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    };

    const estimatedScopeCount = useMemo(() => {
        if (data.count_method === 'full_warehouse') return selectedWarehouse?.stocked_variants_count ?? 0;
        if (data.count_method === 'category') {
            return variants.filter((v) => v.product?.category_id && data.category_ids.includes(v.product.category_id)).length;
        }
        if (data.count_method === 'brand') {
            return variants.filter((v) => v.product?.brand_id && data.brand_ids.includes(v.product.brand_id)).length;
        }
        return data.variant_ids.length;
    }, [data.count_method, data.category_ids, data.brand_ids, data.variant_ids, selectedWarehouse, variants]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/stock-counts');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Stock Count" />
            <form onSubmit={submit} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
                <PageHeader
                    title="New Physical Stock Count"
                    description="Configure warehouse scope, counting method, movement policy, and blind verification rules."
                    icon={ClipboardList}
                    accent="indigo"
                    meta={
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="font-mono text-xs">{nextNumber}</Badge>
                            <Badge variant="outline" className="text-xs">Draft Session</Badge>
                        </div>
                    }
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        <ErpSectionCard title="1. Count Information & Warehouse Scope" description="Identify the audit session and target inventory location." icon={WarehouseIcon} accent="indigo">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <Label className="text-xs">Count Title *</Label>
                                    <Input
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        placeholder="e.g. Monthly Main Warehouse Audit"
                                        required
                                    />
                                    <InputError message={errors.title} />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Scheduled Date *</Label>
                                    <Input
                                        type="date"
                                        value={data.scheduled_date}
                                        onChange={(e) => setData('scheduled_date', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.scheduled_date} />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Target Warehouse *</Label>
                                    <Select
                                        value={data.warehouse_id}
                                        onValueChange={(v) => {
                                            const wh = warehouses.find((w) => String(w.id) === v);
                                            setData('warehouse_id', v);
                                            setData('shop_id', wh?.shop_id ? String(wh.shop_id) : '');
                                        }}
                                    >
                                        <SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger>
                                        <SelectContent>
                                            {warehouses.map((w) => (
                                                <SelectItem key={w.id} value={String(w.id)}>
                                                    {w.name} {w.code ? `(${w.code})` : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.warehouse_id} />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Notes / Instructions</Label>
                                    <Input
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder="Optional instructions for counters..."
                                    />
                                </div>
                            </div>

                            {selectedWarehouse && (
                                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs">
                                    <span className="inline-flex items-center gap-1 font-medium">
                                        <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                                        {selectedWarehouse.shop?.name || 'Independent Warehouse'}
                                    </span>
                                    <span>·</span>
                                    <span>Stocked Variants: <strong>{selectedWarehouse.stocked_variants_count ?? 0}</strong></span>
                                    <span>·</span>
                                    <span>Active Batches: <strong>{selectedWarehouse.active_batches_count ?? 0}</strong></span>
                                    <Badge variant="outline" className="ml-auto capitalize">{selectedWarehouse.status || 'active'}</Badge>
                                </div>
                            )}
                        </ErpSectionCard>

                        <ErpSectionCard title="2. Counting Method & Product Scope" description="Select how inventory lines are scoped for this count." icon={Layers} accent="violet">
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                {COUNT_METHODS.map((m) => {
                                    const active = data.count_method === m.key;
                                    return (
                                        <button
                                            key={m.key}
                                            type="button"
                                            onClick={() => setData('count_method', m.key)}
                                            className={`rounded-xl border p-3 text-left transition ${
                                                active
                                                    ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                                                    : 'hover:bg-muted/40'
                                            }`}
                                        >
                                            <div className="text-xs font-semibold">{m.label}</div>
                                            <div className="mt-1 text-[11px] leading-snug text-muted-foreground">{m.desc}</div>
                                        </button>
                                    );
                                })}
                            </div>

                            {data.count_method === 'category' && (
                                <div className="mt-4 space-y-2 rounded-lg border bg-muted/20 p-3">
                                    <Label className="text-xs">Select Categories ({data.category_ids.length} selected)</Label>
                                    <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                                        {categories.map((cat) => (
                                            <label key={cat.id} className="flex cursor-pointer items-center gap-2 rounded border bg-background px-2.5 py-1.5 text-xs">
                                                <Checkbox
                                                    checked={data.category_ids.includes(cat.id)}
                                                    onCheckedChange={() => toggleId('category_ids', cat.id)}
                                                />
                                                <span>{cat.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {data.count_method === 'brand' && (
                                <div className="mt-4 space-y-2 rounded-lg border bg-muted/20 p-3">
                                    <Label className="text-xs">Select Brands ({data.brand_ids.length} selected)</Label>
                                    <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                                        {brands.map((brand) => (
                                            <label key={brand.id} className="flex cursor-pointer items-center gap-2 rounded border bg-background px-2.5 py-1.5 text-xs">
                                                <Checkbox
                                                    checked={data.brand_ids.includes(brand.id)}
                                                    onCheckedChange={() => toggleId('brand_ids', brand.id)}
                                                />
                                                <span>{brand.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {['selected_products', 'cycle_count', 'batch_wise'].includes(data.count_method) && (
                                <div className="mt-4 space-y-2.5 rounded-lg border bg-muted/20 p-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Label className="text-xs">Select Products / Variants ({data.variant_ids.length} selected)</Label>
                                        <div className="relative w-64">
                                            <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input
                                                className="h-7 bg-background pl-8 text-xs"
                                                placeholder="Search name, Bangla, SKU..."
                                                value={variantSearch}
                                                onChange={(e) => setVariantSearch(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                                        {filteredVariants.map((v) => (
                                            <label key={v.id} className="flex cursor-pointer items-center gap-2 rounded border bg-background px-2.5 py-1.5 text-xs">
                                                <Checkbox
                                                    checked={data.variant_ids.includes(v.id)}
                                                    onCheckedChange={() => toggleId('variant_ids', v.id)}
                                                />
                                                <div className="min-w-0 flex-1 truncate">
                                                    <span className="font-medium">{v.product?.name}</span>
                                                    <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{v.sku}</span>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </ErpSectionCard>

                        <ErpSectionCard title="3. Movement & Blind Verification Policies" description="Control how intervening movements and expected quantities behave during counting." icon={ShieldCheck} accent="emerald">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <button
                                    type="button"
                                    onClick={() => setData('movement_policy', 'movement_aware')}
                                    className={`rounded-xl border p-3.5 text-left transition ${
                                        data.movement_policy === 'movement_aware'
                                            ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                                            : 'hover:bg-muted/40'
                                    }`}
                                >
                                    <div className="text-xs font-semibold">Movement-Aware Counting</div>
                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                        Warehouse operations continue while sales, purchases, and transfers reconcile against observation timestamps.
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setData('movement_policy', 'controlled_freeze')}
                                    className={`rounded-xl border p-3.5 text-left transition ${
                                        data.movement_policy === 'controlled_freeze'
                                            ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                                            : 'hover:bg-muted/40'
                                    }`}
                                >
                                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                                        <Lock className="h-3.5 w-3.5" /> Controlled Stock Freeze
                                    </div>
                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                        Temporarily restricts stock movements inside the counted warehouse scope until completion or cancellation.
                                    </div>
                                </button>
                            </div>

                            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border bg-muted/20 p-3.5">
                                <Checkbox
                                    checked={data.is_blind}
                                    onCheckedChange={(v) => setData('is_blind', Boolean(v))}
                                    className="mt-0.5"
                                />
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                                        <EyeOff className="h-3.5 w-3.5 text-indigo-600" /> Enable Blind Counting
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                        Hides expected system quantities, discrepancies, and acquisition costs from counters in both the API response and UI until submission.
                                    </div>
                                </div>
                            </label>

                            {employees.length > 0 && (
                                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                                    <Users className="h-3.5 w-3.5" />
                                    <span>{employees.length} authorized business user(s) can participate in counting and review.</span>
                                </div>
                            )}
                        </ErpSectionCard>
                    </div>

                    <aside className="lg:col-span-4">
                        <div className="lg:sticky lg:top-6">
                            <ErpSectionCard title="Count Summary" description="Configuration preview" icon={Calculator} accent="teal">
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Reference</span>
                                        <span className="font-mono font-medium">{nextNumber}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Warehouse</span>
                                        <span className="font-medium">{selectedWarehouse?.name ?? '—'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Method</span>
                                        <span className="capitalize font-medium">{data.count_method.replace(/_/g, ' ')}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Movement Policy</span>
                                        <span className="capitalize font-medium">{data.movement_policy.replace(/_/g, ' ')}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Blind Verification</span>
                                        <Badge variant={data.is_blind ? 'default' : 'outline'} className="text-xs">
                                            {data.is_blind ? 'Enabled' : 'Open'}
                                        </Badge>
                                    </div>
                                    <div className="flex justify-between border-t pt-3">
                                        <span className="text-muted-foreground">Estimated Scope</span>
                                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                            {estimatedScopeCount} variant(s)
                                        </span>
                                    </div>
                                    <div className="rounded-lg border bg-muted/30 p-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5" />
                                        Non-posting draft — no stock balances are altered until G069 adjustment posting.
                                    </div>
                                </div>
                            </ErpSectionCard>
                        </div>
                    </aside>
                </div>

                <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-muted-foreground">Creates a draft count session ready to start.</span>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" size="sm" asChild>
                                <Link href="/grocery/stock-counts">
                                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Cancel
                                </Link>
                            </Button>
                            <Button type="submit" size="sm" disabled={processing}>
                                <Save className="mr-1.5 h-4 w-4" />
                                {processing ? 'Creating...' : 'Create Count'}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
