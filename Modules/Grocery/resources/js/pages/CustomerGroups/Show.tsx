import { Head, Link, router } from '@inertiajs/react';
import { Calculator, Edit, History, Layers, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    group: any;
    members: any[];
    availableCustomers: any[];
    history: any[];
    variants: { id: number; name: string; sku: string; product?: { name: string } | null }[];
    shops: { id: number; name: string }[];
    canManage: boolean;
}

export default function CustomerGroupShow({ group, members, availableCustomers, history, variants, shops, canManage }: Props) {
    const [tab, setTab] = useState<'overview' | 'members' | 'pricing' | 'history'>('overview');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    const [variantId, setVariantId] = useState(variants[0]?.id ? String(variants[0].id) : '');
    const [shopId, setShopId] = useState('none');
    const [quantity, setQuantity] = useState('1');
    const [previewResult, setPreviewResult] = useState<any>(null);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Groups', href: '/grocery/customer-groups' },
        { title: group.group_code, href: `/grocery/customer-groups/${group.id}` },
    ];

    const toggleId = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const submitBulkAssign = () => {
        if (selectedIds.length === 0) return;
        router.post(
            `/grocery/customer-groups/${group.id}/bulk-assign`,
            { customer_ids: selectedIds },
            { onSuccess: () => setSelectedIds([]) },
        );
    };

    const runPricingPreview = async () => {
        if (!variantId) return;
        const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/customer-groups/pricing-preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
            body: JSON.stringify({
                variant_id: Number(variantId),
                customer_group_id: group.id,
                shop_id: shopId !== 'none' ? Number(shopId) : null,
                quantity: Number(quantity) || 1,
            }),
        });
        setPreviewResult(await res.json());
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={group.name} />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={group.name}
                    description={group.description || `Customer Group ${group.group_code}`}
                    icon={Layers}
                    accent="indigo"
                    meta={
                        <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary" className="font-mono text-xs">{group.group_code}</Badge>
                            <Badge variant="outline" className="capitalize">{group.pricing_preference} tier</Badge>
                            <Badge variant="outline" className="capitalize">{group.status}</Badge>
                            {group.is_default && <Badge>Default</Badge>}
                        </div>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/customer-groups">Back</Link>
                            </Button>
                            {canManage && (
                                <Button size="sm" variant="outline" asChild>
                                    <Link href={`/grocery/customer-groups/${group.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" /> Edit Group
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    <Button size="sm" variant={tab === 'overview' ? 'default' : 'ghost'} onClick={() => setTab('overview')}>Overview</Button>
                    <Button size="sm" variant={tab === 'members' ? 'default' : 'ghost'} onClick={() => setTab('members')}>
                        Members ({members.length})
                    </Button>
                    <Button size="sm" variant={tab === 'pricing' ? 'default' : 'ghost'} onClick={() => setTab('pricing')}>
                        Pricing Preview
                    </Button>
                    <Button size="sm" variant={tab === 'history' ? 'default' : 'ghost'} onClick={() => setTab('history')}>
                        History ({history.length})
                    </Button>
                </div>

                {tab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <ErpSectionCard title="Group Configuration" description="Commercial & credit preferences">
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between"><dt className="text-muted-foreground">Pricing Preference</dt><dd className="capitalize">{group.pricing_preference}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">Credit Recommendation</dt><dd className="capitalize">{group.credit_preference}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">Active Members</dt><dd className="font-mono">{members.length}</dd></div>
                            </dl>
                        </ErpSectionCard>
                        <ErpSectionCard title="Policy Notice" description="Credit & inventory isolation">
                            <p className="text-sm text-muted-foreground">
                                Group membership selects a pricing tier preference only. It does not authorize credit sales (G049) or alter historical acquisition costs.
                            </p>
                        </ErpSectionCard>
                    </div>
                )}

                {tab === 'members' && (
                    <div className="space-y-6">
                        {canManage && availableCustomers.length > 0 && (
                            <ErpSectionCard title="Bulk Assign Customers" description="Select customers to assign to this group" icon={Users}>
                                <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border p-3">
                                    {availableCustomers.map((c) => (
                                        <div key={c.id} className="flex items-center gap-2 text-sm">
                                            <Checkbox checked={selectedIds.includes(c.id)} onCheckedChange={() => toggleId(c.id)} />
                                            <span>{c.name}</span>
                                            <span className="font-mono text-xs text-muted-foreground">{c.customer_code}</span>
                                        </div>
                                    ))}
                                </div>
                                <Button size="sm" className="mt-3" disabled={selectedIds.length === 0} onClick={submitBulkAssign}>
                                    <Plus className="mr-1 h-3.5 w-3.5" /> Assign Selected ({selectedIds.length})
                                </Button>
                            </ErpSectionCard>
                        )}
                        <ErpSectionCard title="Current Members" description={`${members.length} assigned customers`}>
                            <div className="space-y-2">
                                {members.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No customers assigned to this group.</p>
                                ) : (
                                    members.map((m) => (
                                        <div key={m.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                            <div>
                                                <Link href={`/grocery/customers/${m.id}`} className="font-medium hover:underline">
                                                    {m.name}
                                                </Link>
                                                <div className="font-mono text-xs text-muted-foreground">{m.customer_code}</div>
                                            </div>
                                            {canManage && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => router.delete(`/grocery/customer-groups/${group.id}/members/${m.id}`)}
                                                >
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </ErpSectionCard>
                    </div>
                )}

                {tab === 'pricing' && (
                    <ErpSectionCard title="Read-Only Pricing Preview" description="Test deterministic price resolution without mutating stock or financials" icon={Calculator}>
                        <div className="grid gap-4 sm:grid-cols-4">
                            <div className="space-y-2 sm:col-span-2">
                                <Label>Product Variant</Label>
                                <Select value={variantId} onValueChange={setVariantId}>
                                    <SelectTrigger><SelectValue placeholder="Select variant" /></SelectTrigger>
                                    <SelectContent>
                                        {variants.map((v) => (
                                            <SelectItem key={v.id} value={String(v.id)}>
                                                {v.product?.name ?? ''} — {v.name} ({v.sku})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Shop (Optional)</Label>
                                <Select value={shopId} onValueChange={setShopId}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Business Default</SelectItem>
                                        {shops.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Quantity</Label>
                                <Input type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                            </div>
                        </div>
                        <Button size="sm" className="mt-4" onClick={runPricingPreview}>
                            Resolve Price
                        </Button>
                        {previewResult && (
                            <div className="mt-4 space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
                                <div className="font-medium">
                                    Status: <Badge variant="outline">{previewResult.status}</Badge> · Tier: <Badge variant="secondary">{previewResult.resolved_tier}</Badge>
                                </div>
                                <div>Resolved Price: <span className="font-mono font-semibold">{previewResult.resolved_price ? `BDT ${previewResult.resolved_price}` : 'Price Not Configured'}</span></div>
                                <div className="text-xs text-muted-foreground">{previewResult.explanation}</div>
                            </div>
                        )}
                    </ErpSectionCard>
                )}

                {tab === 'history' && (
                    <ErpSectionCard title="Assignment History" description="Immutable membership audit trail" icon={History}>
                        <div className="space-y-2 text-sm">
                            {history.length === 0 ? (
                                <p className="text-muted-foreground">No assignment history recorded.</p>
                            ) : (
                                history.map((h) => (
                                    <div key={h.id} className="flex items-center justify-between rounded-lg border p-3">
                                        <div>
                                            <span className="font-medium">{h.customer?.name}</span>
                                            <span className="ml-2 text-xs text-muted-foreground">
                                                {h.from_group?.name || 'Unassigned'} → {h.to_group?.name || 'Unassigned'}
                                            </span>
                                        </div>
                                        <span className="font-mono text-xs text-muted-foreground">{h.created_at}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
