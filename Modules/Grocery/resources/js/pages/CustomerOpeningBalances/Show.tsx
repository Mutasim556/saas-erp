import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Edit, FileSpreadsheet, Printer, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    openingBalance: any;
    canManage: boolean;
}

export default function CustomerOpeningBalanceShow({ openingBalance, canManage }: Props) {
    const [reverseReason, setReverseReason] = useState('');

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Opening Balances', href: '/grocery/customer-opening-balances' },
        { title: openingBalance.reference_number, href: `/grocery/customer-opening-balances/${openingBalance.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={openingBalance.reference_number} />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={openingBalance.reference_number}
                    description={`Customer: ${openingBalance.customer?.name} (${openingBalance.customer?.customer_code})`}
                    icon={FileSpreadsheet}
                    accent="emerald"
                    meta={
                        <div className="flex gap-2">
                            <Badge variant="outline" className="capitalize">{openingBalance.opening_type.replace('_', ' ')}</Badge>
                            <Badge variant="secondary" className="capitalize">{openingBalance.status}</Badge>
                        </div>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => window.print()}>
                                <Printer className="mr-2 h-4 w-4" /> Print
                            </Button>
                            {canManage && openingBalance.status === 'draft' && (
                                <>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={`/grocery/customer-opening-balances/${openingBalance.id}/edit`}>
                                            <Edit className="mr-2 h-4 w-4" /> Edit Draft
                                        </Link>
                                    </Button>
                                    <Button
                                        size="sm"
                                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                                        onClick={() => router.post(`/grocery/customer-opening-balances/${openingBalance.id}/post`)}
                                    >
                                        <CheckCircle2 className="mr-2 h-4 w-4" /> Post Opening Balance
                                    </Button>
                                </>
                            )}
                        </>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-2">
                    <ErpSectionCard title="Opening Balance Details">
                        <dl className="space-y-3 text-sm">
                            <div className="flex justify-between"><dt className="text-muted-foreground">Amount</dt><dd className="font-mono font-semibold">BDT {Number(openingBalance.amount).toLocaleString()}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Effective Date</dt><dd>{openingBalance.opening_date}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Due Date</dt><dd>{openingBalance.due_date || '—'}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Source Reference</dt><dd>{openingBalance.source_reference || '—'}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Shop Attribution</dt><dd>{openingBalance.shop?.name || 'Business-wide'}</dd></div>
                        </dl>
                    </ErpSectionCard>

                    {canManage && openingBalance.status === 'posted' && (
                        <ErpSectionCard title="Compensating Reversal" description="Reverse only if no dependent settlements exist.">
                            <div className="flex gap-2">
                                <Input
                                    placeholder="Reason for reversal *"
                                    value={reverseReason}
                                    onChange={(e) => setReverseReason(e.target.value)}
                                />
                                <Button
                                    variant="destructive"
                                    disabled={!reverseReason.trim()}
                                    onClick={() =>
                                        router.post(`/grocery/customer-opening-balances/${openingBalance.id}/reverse`, {
                                            reason: reverseReason,
                                        })
                                    }
                                >
                                    <RotateCcw className="mr-2 h-4 w-4" /> Reverse
                                </Button>
                            </div>
                        </ErpSectionCard>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
