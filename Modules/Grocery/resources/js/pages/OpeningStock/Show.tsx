import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Download, Edit, Send, Undo2, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface OpeningStockItem {
    id: number;
    quantity: string;
    base_quantity: string;
    opening_unit_cost: string | null;
    opening_total_cost: string | null;
    stock_movement_id: number | null;
    variant: { id: number; sku: string; name: string; product?: { id: number; name: string } | null } | null;
    base_unit: { id: number; short_name: string } | null;
}

interface Props {
    document: {
        id: number;
        reference_number: string;
        opening_date: string;
        status: string;
        notes: string | null;
        reversal_reason: string | null;
        warehouse: { id: number; name: string; code: string; shop?: { id: number; name: string } | null } | null;
        creator: { id: number; name: string } | null;
        poster: { id: number; name: string } | null;
        posted_at: string | null;
        items: OpeningStockItem[];
    };
    validation: {
        valid: boolean;
        errors: string[];
        warnings: string[];
    };
}

export default function OpeningStockShow({ document, validation }: Props) {
    const [reversalReason, setReversalReason] = useState('');
    const [showReverseForm, setShowReverseForm] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Opening Stock', href: '/grocery/opening-stock' },
        { title: document.reference_number, href: `/grocery/opening-stock/${document.id}` },
    ];

    const handlePost = () => {
        router.post(`/grocery/opening-stock/${document.id}/post`, {
            idempotency_key: `os-ui-${document.id}`,
        });
    };

    const handleCancel = () => {
        router.post(`/grocery/opening-stock/${document.id}/cancel`);
    };

    const handleReverse = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(`/grocery/opening-stock/${document.id}/reverse`, { reason: reversalReason });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Opening Stock ${document.reference_number}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{document.reference_number}</h1>
                            <Badge variant="outline" className="uppercase">
                                {document.status}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Warehouse: {document.warehouse?.name ?? '—'} · Opening Date: {document.opening_date}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a href={`/grocery/opening-stock/${document.id}/export`}>
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>

                        {document.status === 'draft' && (
                            <>
                                <Button variant="outline" asChild>
                                    <Link href={`/grocery/opening-stock/${document.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" />
                                        Edit Draft
                                    </Link>
                                </Button>
                                <Button variant="outline" onClick={handleCancel}>
                                    <XCircle className="mr-2 h-4 w-4" />
                                    Cancel Draft
                                </Button>
                                <Button onClick={handlePost} disabled={!validation.valid}>
                                    <Send className="mr-2 h-4 w-4" />
                                    Post Stock
                                </Button>
                            </>
                        )}

                        {document.status === 'posted' && (
                            <Button variant="destructive" onClick={() => setShowReverseForm(!showReverseForm)}>
                                <Undo2 className="mr-2 h-4 w-4" />
                                Reverse Document
                            </Button>
                        )}
                    </div>
                </div>

                {!validation.valid && document.status === 'draft' && (
                    <Card className="border-destructive/50 bg-destructive/5">
                        <CardContent className="pt-4">
                            <div className="flex items-start gap-2 text-sm text-destructive">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                <ul className="list-disc pl-4">
                                    {validation.errors.map((err, i) => (
                                        <li key={i}>{err}</li>
                                    ))}
                                </ul>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {showReverseForm && document.status === 'posted' && (
                    <Card className="border-destructive/50">
                        <CardHeader>
                            <CardTitle className="text-base">Reverse Posted Opening Stock</CardTitle>
                            <CardDescription>
                                This posts compensating outbound movements to reverse this opening stock document.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleReverse} className="flex flex-col gap-3 sm:flex-row">
                                <Input
                                    required
                                    placeholder="Enter reversal reason..."
                                    value={reversalReason}
                                    onChange={(e) => setReversalReason(e.target.value)}
                                    className="flex-1"
                                />
                                <Button type="submit" variant="destructive">
                                    Confirm Reversal
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Opening Stock Lines ({document.items.length})</CardTitle>
                        <CardDescription>
                            {document.poster
                                ? `Posted by ${document.poster.name} at ${document.posted_at ?? ''}`
                                : `Created by ${document.creator?.name ?? '—'}`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-3 py-2.5 font-medium">Product / Variant</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Quantity</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Base Quantity</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Unit Cost (BDT)</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Total Cost (BDT)</th>
                                    <th className="px-3 py-2.5 text-right font-medium">Movement</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {document.items.map((item) => (
                                    <tr key={item.id}>
                                        <td className="px-3 py-2.5">
                                            <div className="font-medium">{item.variant?.product?.name ?? '—'}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {item.variant?.name} ({item.variant?.sku})
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5 text-right">{item.quantity}</td>
                                        <td className="px-3 py-2.5 text-right font-medium">
                                            {item.base_quantity} {item.base_unit?.short_name ?? ''}
                                        </td>
                                        <td className="px-3 py-2.5 text-right">
                                            {item.opening_unit_cost ?? (
                                                <span className="text-xs text-amber-600 dark:text-amber-400">
                                                    Unknown
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 text-right">
                                            {item.opening_total_cost ?? '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-right">
                                            {item.stock_movement_id ? (
                                                <Badge variant="outline" className="text-emerald-600">
                                                    <CheckCircle2 className="mr-1 h-3 w-3" />#{item.stock_movement_id}
                                                </Badge>
                                            ) : (
                                                '—'
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
