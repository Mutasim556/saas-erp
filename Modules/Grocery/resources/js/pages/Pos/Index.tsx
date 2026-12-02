import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Barcode,
    Minus,
    Moon,
    Package,
    Plus,
    Search,
    ShoppingBasket,
    ShoppingCart,
    Store,
    Sun,
    Trash2,
    User,
    Warehouse,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppearance } from '@/hooks/use-appearance';

interface CatalogItem {
    id: number;
    product_id: number;
    sku: string;
    name: string;
    name_bn?: string | null;
    variant_name: string;
    product_type: string;
    category_name?: string | null;
    unit_short_name: string;
    image_path?: string | null;
    resolved_price: string | null;
    resolved_tier: string;
    price_status: string;
    available_quantity: string;
    on_hand_quantity: string;
    stock_initialized: boolean;
}

interface CartItem extends CatalogItem {
    quantity: number;
}

interface Props {
    business: { id: number; name: string };
    shop: { id: number; name: string; code: string } | null;
    warehouse: { id: number; name: string; code: string } | null;
    operator: { id: number; name: string };
    categories: { id: number; name: string; name_bn?: string | null }[];
    customers: { id: number; customer_code: string; name: string; is_walk_in: boolean; pricing_preference: string; group_name?: string | null }[];
    selectedCustomerId: string;
    catalog: { data: CatalogItem[]; total: number; current_page: number; last_page: number };
    filters: { category_id: string; search: string };
}

export default function PosIndex({
    business,
    shop,
    warehouse,
    operator,
    categories = [],
    customers = [],
    selectedCustomerId,
    catalog,
    filters,
}: Props) {
    const { appearance, updateAppearance } = useAppearance();
    const searchRef = useRef<HTMLInputElement>(null);

    const [search, setSearch] = useState(filters.search);
    const [categoryId, setCategoryId] = useState(filters.category_id);
    const [customerId, setCustomerId] = useState(selectedCustomerId);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [mobileCartOpen, setMobileCartOpen] = useState(false);
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

    useEffect(() => {
        const onOnline = () => setIsOnline(true);
        const onOffline = () => setIsOnline(false);
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);

        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.key === '/' && document.activeElement?.tagName !== 'INPUT') || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                searchRef.current?.focus();
            } else if (e.key === 'Escape') {
                setMobileCartOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const reloadCatalog = (nextSearch: string, nextCategory: string, nextCustomer: string) => {
        router.get(
            '/grocery/pos',
            {
                search: nextSearch || undefined,
                category_id: nextCategory !== 'all' ? nextCategory : undefined,
                customer_id: nextCustomer || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const selectedCustomer = customers.find((c) => String(c.id) === String(customerId));

    const addToCart = (item: CatalogItem) => {
        if (!warehouse || item.price_status !== 'resolved' || item.resolved_price === null) return;
        setCart((prev) => {
            const existing = prev.find((c) => c.id === item.id);
            if (existing) {
                return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
            }
            return [...prev, { ...item, quantity: 1 }];
        });
    };

    const updateQty = (id: number, delta: number) => {
        setCart((prev) =>
            prev
                .map((c) => (c.id === id ? { ...c, quantity: Math.max(0, Number((c.quantity + delta).toFixed(3))) } : c))
                .filter((c) => c.quantity > 0),
        );
    };

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + Number(item.resolved_price ?? 0) * item.quantity, 0),
        [cart],
    );

    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
            <Head title={`POS — ${business.name}`} />

            {/* Dedicated POS Header */}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2.5">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShoppingBasket className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-base font-bold tracking-tight">{business.name} POS</span>
                            <Badge variant="secondary" className="text-[11px]">G053 Foundation</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><Store className="h-3.5 w-3.5" /> {shop?.name || 'No Shop'}</span>
                            <span className="flex items-center gap-1"><Warehouse className="h-3.5 w-3.5" /> {warehouse?.name || 'No Selling Warehouse'}</span>
                            <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" /> {operator.name}</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Badge variant={isOnline ? 'outline' : 'destructive'} className="gap-1 text-xs">
                        {isOnline ? <Wifi className="h-3 w-3 text-emerald-600" /> : <WifiOff className="h-3 w-3" />}
                        {isOnline ? 'Online' : 'Offline'}
                    </Badge>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => updateAppearance(appearance === 'dark' ? 'light' : 'dark')}
                        aria-label="Toggle theme"
                    >
                        {appearance === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery">
                            <ArrowLeft className="mr-1.5 h-4 w-4" /> Exit POS
                        </Link>
                    </Button>
                </div>
            </header>

            {!warehouse && (
                <div className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>No active selling warehouse is configured for {shop?.name || 'this shop'}. Selling is blocked until a warehouse is assigned.</span>
                </div>
            )}

            {/* 60 / 40 Desktop Split */}
            <div className="grid min-h-0 flex-1 lg:grid-cols-12">
                {/* Left 60% — Search, Categories, Product Grid */}
                <div className="flex min-h-0 flex-col border-r lg:col-span-7">
                    <div className="space-y-3 border-b p-4">
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    ref={searchRef}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && reloadCatalog(search, categoryId, customerId)}
                                    placeholder="Search product name, Bangla name, SKU... (Press /)"
                                    className="h-11 pl-9"
                                />
                            </div>
                            <Button type="button" variant="outline" className="h-11 px-3" title="Barcode input ready (G054)">
                                <Barcode className="h-4 w-4" />
                            </Button>
                            <Button type="button" className="h-11 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => reloadCatalog(search, categoryId, customerId)}>
                                Search
                            </Button>
                        </div>

                        <div className="flex gap-2 overflow-x-auto pb-1">
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryId === 'all' ? 'default' : 'outline'}
                                onClick={() => {
                                    setCategoryId('all');
                                    reloadCatalog(search, 'all', customerId);
                                }}
                            >
                                All Products
                            </Button>
                            {categories.map((cat) => (
                                <Button
                                    key={cat.id}
                                    type="button"
                                    size="sm"
                                    variant={categoryId === String(cat.id) ? 'default' : 'outline'}
                                    onClick={() => {
                                        const next = String(cat.id);
                                        setCategoryId(next);
                                        reloadCatalog(search, next, customerId);
                                    }}
                                    className="shrink-0"
                                >
                                    {cat.name}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        {catalog.data.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                                <Package className="mb-2 h-10 w-10 opacity-40" />
                                <p className="text-sm font-medium">No matching products found</p>
                            </div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {catalog.data.map((item) => {
                                    const hasPrice = item.price_status === 'resolved' && item.resolved_price !== null;
                                    const avail = Number(item.available_quantity);
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            disabled={!warehouse || !hasPrice}
                                            onClick={() => addToCart(item)}
                                            className="flex flex-col justify-between rounded-xl border bg-card p-3 text-left transition-all duration-150 hover:border-emerald-500/50 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                                                        <Package className="h-5 w-5" />
                                                    </div>
                                                    <Badge variant={avail > 0 ? 'secondary' : 'destructive'} className="text-[10px]">
                                                        {item.stock_initialized ? `${avail} ${item.unit_short_name}` : 'No Stock'}
                                                    </Badge>
                                                </div>
                                                <div className="mt-2.5 text-sm font-semibold leading-snug">{item.name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.variant_name} · {item.sku}
                                                </div>
                                            </div>
                                            <div className="mt-3 flex items-baseline justify-between border-t pt-2">
                                                <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
                                                    {hasPrice ? `৳${Number(item.resolved_price).toLocaleString()}` : 'Price Not Configured'}
                                                </span>
                                                <span className="text-[11px] text-muted-foreground">/{item.unit_short_name}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right 40% — Customer, Cart, Summary */}
                <div className={`${mobileCartOpen ? 'fixed inset-0 z-50 flex' : 'hidden'} flex-col bg-card lg:static lg:col-span-5 lg:flex`}>
                    <div className="flex items-center justify-between border-b p-4">
                        <div className="flex-1 pr-2">
                            <Select
                                value={customerId}
                                onValueChange={(v) => {
                                    setCustomerId(v);
                                    reloadCatalog(search, categoryId, v);
                                }}
                            >
                                <SelectTrigger className="h-11">
                                    <SelectValue placeholder="Select customer" />
                                </SelectTrigger>
                                <SelectContent>
                                    {customers.map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>
                                            {c.customer_code} — {c.name} {c.is_walk_in ? '(Walk-in)' : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {selectedCustomer && (
                                <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                                    <Badge variant="outline" className="capitalize">{selectedCustomer.pricing_preference} tier</Badge>
                                    {selectedCustomer.group_name && <span>{selectedCustomer.group_name}</span>}
                                </div>
                            )}
                        </div>
                        {mobileCartOpen && (
                            <Button type="button" variant="ghost" size="icon" onClick={() => setMobileCartOpen(false)} className="lg:hidden">
                                <X className="h-5 w-5" />
                            </Button>
                        )}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        {cart.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                                <ShoppingCart className="mb-2 h-10 w-10 opacity-40" />
                                <p className="text-sm font-medium">Cart is empty</p>
                                <p className="text-xs">Select a product from the catalog to add it to the draft cart.</p>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {cart.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-sm font-medium">{item.name}</div>
                                            <div className="text-xs text-muted-foreground">
                                                ৳{Number(item.resolved_price).toLocaleString()} / {item.unit_short_name}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => updateQty(item.id, -1)}>
                                                <Minus className="h-3.5 w-3.5" />
                                            </Button>
                                            <span className="w-8 text-center font-mono text-sm font-medium">{item.quantity}</span>
                                            <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => updateQty(item.id, 1)}>
                                                <Plus className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => updateQty(item.id, -item.quantity)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="space-y-3 border-t bg-muted/20 p-4">
                        <div className="flex items-baseline justify-between">
                            <span className="text-sm text-muted-foreground">Advisory Subtotal ({cart.length} items)</span>
                            <span className="font-mono text-2xl font-bold">৳{subtotal.toLocaleString()}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <Button type="button" variant="outline" className="h-11" disabled={cart.length === 0} onClick={() => setCart([])}>
                                Clear Cart
                            </Button>
                            <Button type="button" className="h-11" disabled title="Checkout & posting will be enabled in G060–G063">
                                Checkout (G060)
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Cart Toggle */}
            <div className="border-t bg-card p-3 lg:hidden">
                <Button type="button" className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setMobileCartOpen(true)}>
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    View Cart ({cart.length}) · ৳{subtotal.toLocaleString()}
                </Button>
            </div>
        </div>
    );
}
