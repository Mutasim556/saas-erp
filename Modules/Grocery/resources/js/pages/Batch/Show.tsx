import { Head, Link, router } from '@inertiajs/react';
import { Archive, CheckCircle2, Edit, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    batch: {
        id: number;
        batch_code: string;
        manufacturer_batch_number: string | null;
        manufacturing_date: string | null;
        expiry_date: string | null;
        status: string;
        block_reason: string | null;
        notes: string | null;
        variant?: {
            sku: string;
            name: string;
            product?: { name: string } | null;
            base_unit?: { short_name: string } | null;
        } | null;
        balances: {
            id: number;
            quantity_on_hand: string;
            warehouse?: { id: number; name: string; code: string } | null;
            base_unit?: { short_name: string } | null;
        }[];
    };
    allocations: {
        id: number;
        base_quantity: string;
        created_at: string;
        base_unit?: { short_name: string } | null;
        stock_movement?: {
            id: number;
            movement_type: string;
            direction: string;
            warehouse?: { name: string } | null;
        } | null;
    }[];
}

export default function BatchShow({ batch, allocations }: Props) {
    const [blockReason, setBlockReason] = useState('');
    const [showBlockForm, setShowBlockForm] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Batch Management', href: '/grocery/batches' },
        { title: batch.batch_code, href: `/grocery/batches/${batch.id}` },
    ];

    const handleBlock = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(`/grocery/batches/${batch.id}/block`, { reason: blockReason });
    };

    const handleUnblock = () => {
        router.post(`/grocery/batches/${batch.id}/unblock`);
    };

    const handleArchive = () => {
        router.post(`/grocery/batches/${batch.id}/archive`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Batch ${batch.batch_code}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{batch.batch_code}</h1>
                            <Badge variant="outline" className="uppercase">
                                {batch.status}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            {batch.variant?.product?.name ?? ''} — {batch.variant?.name ?? ''} ({batch.variant?.sku ?? ''})
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <Link href={`/grocery/batches/${batch.id}/edit`}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Metadata
                            </Link>
                        </Button>
                        {batch.status === 'active' && (
                            <Button variant="destructive" onClick={() => setShowBlockForm(!showBlockForm)}>
                                <ShieldAlert className="mr-2 h-4 w-4" />
                                Block Batch
                            </Button>
                        )}
                        {batch.status === 'blocked' && (
                            <Button onClick={handleUnblock}>
                                <CheckCircle2 className="mr-2 h-4 w-4" />
                                Unblock Batch
                            </Button>
                        )}
                        {batch.status !== 'archived' && (
                            <Button variant="outline" onClick={handleArchive}>
                                <Archive className="mr-2 h-4 w-4" />
                                Archive
                            </Button>
                        )}
                    </div>
                </div>

                {showBlockForm && batch.status === 'active' && (
                    <Card className="border-destructive/50">
                        <CardHeader>
                            <CardTitle className="text-base">Block / Quarantine Batch</CardTitle>
                            <CardDescription>
                                Blocked batches remain in physical inventory but are excluded from ordinary outgoing stock.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleBlock} className="flex flex-col gap-3 sm:flex-row">
                                <Input
                                    required
                                    placeholder="Enter block reason..."
                                    value={blockReason}
                                    onChange={(e) => setBlockReason(e.target.value)}
                                    className="flex-1"
                                />
                                <Button type="submit" variant="destructive">
                                    Confirm Block
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Warehouse Batch Balances</CardTitle>
                            <CardDescription>Physical stock by warehouse</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {batch.balances.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No warehouse stock recorded for this batch yet.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {batch.balances.map((bal) => (
                                        <div key={bal.id} className="flex items-center justify-between rounded-lg border p-3">
                                            <span className="font-medium">{bal.warehouse?.name ?? '—'}</span>
                                            <span className="font-semibold">
                                                {bal.quantity_on_hand} {bal.base_unit?.short_name ?? ''}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Batch Movement Allocations</CardTitle>
                            <CardDescription>Recent immutable stock movement allocations</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {allocations.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No movement allocations recorded for this batch yet.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {allocations.map((alloc) => (
                                        <div key={alloc.id} className="flex items-center justify-between rounded-lg border p-3">
                                            <div>
                                                <div className="font-medium">
                                                    {alloc.stock_movement?.movement_type ?? 'Movement'}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {alloc.stock_movement?.warehouse?.name ?? '—'}
                                                </div>
                                            </div>
                                            <span className="font-semibold">
                                                {alloc.base_quantity} {alloc.base_unit?.short_name ?? ''}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
