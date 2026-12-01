import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Lock, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    audit: {
        checked_at: string;
        negative_physical_count: number;
        negative_batch_count: number;
        critical_count: number;
        warning_count: number;
        issues: { severity: string; code: string; message: string }[];
        is_safe: boolean;
    };
    rejections: any[];
    restrictedStock: any[];
    validationResult: {
        valid: boolean;
        error_code: string | null;
        message: string;
        physical_quantity: string;
        eligible_quantity: string;
        requested_quantity: string;
    } | null;
    variants: { id: number; name: string; sku: string; product?: { name: string } | null }[];
    warehouses: { id: number; name: string; code: string }[];
    batches: { id: number; batch_code: string; variant_id: number }[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Safety', href: '/grocery/stock-safety' },
];

export default function StockSafetyIndex({
    audit,
    rejections,
    restrictedStock,
    validationResult,
    variants,
    warehouses,
    batches,
}: Props) {
    const [tab, setTab] = useState<'audit' | 'rejections' | 'restricted' | 'validate' | 'policies'>('audit');

    const { data, setData, post, processing } = useForm({
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
        warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        quantity: '1',
        batch_id: '',
    });

    const runAudit = () => {
        router.post('/grocery/stock-safety/audit', {}, { preserveScroll: true });
    };

    const runValidation = (e: React.FormEvent) => {
        e.preventDefault();
        setTab('validate');
        post('/grocery/stock-safety/validate', { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Safety" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Stock Safety &amp; Negative Stock Prevention</h1>
                        <p className="text-sm text-muted-foreground">
                            Enforced non-negative inventory invariants, integrity audits, and advisory stock validation.
                        </p>
                    </div>
                    <Button onClick={runAudit}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Run Safety Audit
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Safety Status</CardTitle>
                            {audit.is_safe ? (
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                            ) : (
                                <ShieldAlert className="h-4 w-4 text-rose-500" />
                            )}
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{audit.is_safe ? 'Safe' : 'Issues Found'}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Critical Issues</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{audit.critical_count}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Rejected Attempts</CardTitle>
                            <Lock className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{rejections.length}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Restricted Variants</CardTitle>
                            <ShieldAlert className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{restrictedStock.length}</div>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {(['audit', 'rejections', 'restricted', 'validate', 'policies'] as const).map((t) => (
                        <Button key={t} variant={tab === t ? 'default' : 'ghost'} size="sm" onClick={() => setTab(t)}>
                            {t === 'audit' && 'Safety Audit'}
                            {t === 'rejections' && 'Rejected Transactions'}
                            {t === 'restricted' && 'Restricted Inventory'}
                            {t === 'validate' && 'Stock Validation'}
                            {t === 'policies' && 'Safety Policies'}
                        </Button>
                    ))}
                </div>

                {tab === 'audit' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Safety Audit Results</CardTitle>
                            <CardDescription>Last checked: {new Date(audit.checked_at).toLocaleString()}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {audit.issues.length === 0 ? (
                                <div className="flex flex-col items-center py-8 text-center">
                                    <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-500" />
                                    <p className="font-medium">No critical or warning integrity issues detected</p>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {audit.issues.map((issue, idx) => (
                                        <div key={idx} className="flex items-center justify-between rounded-lg border p-3">
                                            <div>
                                                <Badge variant={issue.severity === 'critical' ? 'destructive' : 'outline'}>
                                                    {issue.severity}
                                                </Badge>
                                                <span className="ml-2 font-mono text-xs">{issue.code}</span>
                                                <p className="mt-1 text-sm">{issue.message}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'rejections' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Rejected Transaction Audit ({rejections.length})</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {rejections.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No rejected transactions recorded.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Operation</th>
                                            <th className="px-3 py-2 font-medium">Variant</th>
                                            <th className="px-3 py-2 font-medium">Warehouse</th>
                                            <th className="px-3 py-2 text-right font-medium">Requested</th>
                                            <th className="px-3 py-2 font-medium">Error Code</th>
                                            <th className="px-3 py-2 font-medium">Reason</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {rejections.map((r) => (
                                            <tr key={r.id}>
                                                <td className="px-3 py-2">{r.operation_type}</td>
                                                <td className="px-3 py-2">{r.variant?.sku ?? '—'}</td>
                                                <td className="px-3 py-2">{r.warehouse?.name ?? '—'}</td>
                                                <td className="px-3 py-2 text-right">{r.requested_quantity}</td>
                                                <td className="px-3 py-2 font-mono text-xs">{r.error_code}</td>
                                                <td className="px-3 py-2 text-xs">{r.rejection_reason}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'restricted' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Restricted Inventory ({restrictedStock.length})</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {restrictedStock.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No restricted stock found.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2 text-right font-medium">Physical</th>
                                            <th className="px-3 py-2 text-right font-medium">Eligible</th>
                                            <th className="px-3 py-2 text-right font-medium">Restricted</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {restrictedStock.map((row) => (
                                            <tr key={row.variant_id}>
                                                <td className="px-3 py-2">{row.product_name} ({row.sku})</td>
                                                <td className="px-3 py-2 text-right">{row.physical_quantity}</td>
                                                <td className="px-3 py-2 text-right text-emerald-600">{row.eligible_quantity}</td>
                                                <td className="px-3 py-2 text-right text-amber-600">{row.restricted_quantity}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'validate' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Advisory Stock Validation</CardTitle>
                            <CardDescription>Read-only availability check — does not reserve or mutate stock.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <form onSubmit={runValidation} className="grid gap-3 sm:grid-cols-4 sm:items-end">
                                <div>
                                    <Label className="text-xs">Variant</Label>
                                    <Select value={data.variant_id} onValueChange={(v) => setData('variant_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {variants.map((v) => (
                                                <SelectItem key={v.id} value={String(v.id)}>
                                                    {v.product?.name ?? ''} — {v.sku}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label className="text-xs">Warehouse</Label>
                                    <Select value={data.warehouse_id} onValueChange={(v) => setData('warehouse_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {warehouses.map((w) => (
                                                <SelectItem key={w.id} value={String(w.id)}>
                                                    {w.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label className="text-xs">Quantity</Label>
                                    <Input
                                        type="number"
                                        step="any"
                                        min="0.000001"
                                        value={data.quantity}
                                        onChange={(e) => setData('quantity', e.target.value)}
                                    />
                                </div>
                                <Button type="submit" disabled={processing}>
                                    Validate Stock
                                </Button>
                            </form>

                            {validationResult && (
                                <div className="rounded-lg border p-4">
                                    <div className="flex items-center gap-2 font-semibold">
                                        {validationResult.valid ? (
                                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                                        ) : (
                                            <ShieldAlert className="h-5 w-5 text-rose-500" />
                                        )}
                                        <span>{validationResult.message}</span>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Physical: {validationResult.physical_quantity} · Eligible: {validationResult.eligible_quantity}
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'policies' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Enforced Inventory Safety Policies</CardTitle>
                            <CardDescription>Permanent invariants — negative stock cannot be enabled.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4 text-emerald-500" />
                                <span>Negative physical stock prohibited across all warehouses</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4 text-emerald-500" />
                                <span>Negative batch stock prohibited for batch-tracked variants</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4 text-emerald-500" />
                                <span>Expired and blocked batches excluded from ordinary outgoing consumption</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4 text-emerald-500" />
                                <span>Atomic locking and idempotency enforced inside Central InventoryService</span>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
