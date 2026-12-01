import { Head, router } from '@inertiajs/react';
import { Printer, Send, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    document: any;
}

export default function SupplierOpeningBalanceShow({ document }: Props) {
    const [reason, setReason] = useState('');
    const [showReverse, setShowReverse] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Supplier Opening Balance', href: '/grocery/supplier-opening-balances' },
        { title: document.reference_number, href: `/grocery/supplier-opening-balances/${document.id}` },
    ];

    const handlePost = () => {
        router.post(`/grocery/supplier-opening-balances/${document.id}/post`, {
            idempotency_key: `sob-ui-${document.id}`,
        });
    };

    const handleReverse = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(`/grocery/supplier-opening-balances/${document.id}/reverse`, { reason });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={document.reference_number} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{document.reference_number}</h1>
                            <Badge variant="outline" className="uppercase">
                                {document.status}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Supplier: {document.supplier?.name ?? '—'} · Date: {document.opening_date}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => window.print()}>
                            <Printer className="mr-2 h-4 w-4" />
                            Print Statement
                        </Button>
                        {document.status === 'draft' && (
                            <Button onClick={handlePost}>
                                <Send className="mr-2 h-4 w-4" />
                                Post Opening Balance
                            </Button>
                        )}
                        {document.status === 'posted' && (
                            <Button variant="destructive" onClick={() => setShowReverse(!showReverse)}>
                                <Undo2 className="mr-2 h-4 w-4" />
                                Reverse
                            </Button>
                        )}
                    </div>
                </div>

                {showReverse && document.status === 'posted' && (
                    <Card className="border-destructive/50 print:hidden">
                        <CardHeader>
                            <CardTitle className="text-base">Reverse Posted Opening Balance</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleReverse} className="flex flex-col gap-3 sm:flex-row">
                                <Input required placeholder="Enter reversal reason..." value={reason} onChange={(e) => setReason(e.target.value)} className="flex-1" />
                                <Button type="submit" variant="destructive">
                                    Confirm Reversal
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Opening Payable</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-rose-600">{Number(document.payable_total).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Opening Advance</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-emerald-600">{Number(document.advance_total).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Net Opening Balance</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{Number(document.net_opening_balance).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
