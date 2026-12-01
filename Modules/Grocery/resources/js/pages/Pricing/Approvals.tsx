import { Head, router } from '@inertiajs/react';
import { Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    requests: {
        data: Array<{
            id: number;
            pricing_channel: string;
            current_selling_price: string | null;
            proposed_selling_price: string;
            status: string;
            variant?: { name: string };
        }>;
    };
    can: { approve: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Pending Price Changes', href: '/grocery/price-approvals' },
];

export default function PriceApprovals({ requests, can }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pending Price Changes" />

            <div className="space-y-6 p-4 sm:p-6">
                <div>
                    <h1 className="text-xl font-semibold sm:text-2xl">Pending Price Changes</h1>
                    <p className="text-sm text-muted-foreground">
                        Review and approve or reject proposed retail and wholesale selling price changes.
                    </p>
                </div>

                {requests.data.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center text-sm text-muted-foreground">
                            No pending price change requests.
                        </CardContent>
                    </Card>
                ) : (
                    <Card className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Variant</th>
                                    <th className="px-4 py-3 font-medium">Channel</th>
                                    <th className="px-4 py-3 font-medium">Current</th>
                                    <th className="px-4 py-3 font-medium">Proposed</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {requests.data.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-4 py-3 font-medium">{r.variant?.name}</td>
                                        <td className="px-4 py-3 capitalize">{r.pricing_channel}</td>
                                        <td className="px-4 py-3">{r.current_selling_price ?? '—'} BDT</td>
                                        <td className="px-4 py-3 font-semibold">{r.proposed_selling_price} BDT</td>
                                        <td className="px-4 py-3">
                                            <Badge variant="outline" className="capitalize">{r.status}</Badge>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {can.approve && r.status === 'pending' && (
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/grocery/price-approvals/${r.id}/approve`)}
                                                    >
                                                        <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/grocery/price-approvals/${r.id}/reject`)}
                                                    >
                                                        <X className="mr-1 h-3.5 w-3.5 text-destructive" />
                                                        Reject
                                                    </Button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
