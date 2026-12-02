import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, FileText, Printer, Wallet } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CollectionReceiptModal } from '../../components/CustomerCollections/CollectionReceiptModal';

interface Props {
    collection: any;
    canManage: boolean;
}

export default function CustomerCollectionShow({ collection, canManage }: Props) {
    const [receiptOpen, setReceiptOpen] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Due Collection', href: '/grocery/customer-collections' },
        { title: collection.reference_number, href: `/grocery/customer-collections/${collection.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={collection.reference_number} />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={collection.reference_number}
                    description={`Customer: ${collection.customer?.name} (${collection.customer?.customer_code})`}
                    icon={Wallet}
                    accent="emerald"
                    meta={<Badge variant="secondary" className="capitalize">{collection.status}</Badge>}
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
                                <Printer className="mr-2 h-4 w-4" /> Preview & Print Receipt
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => window.open(`/grocery/customer-collections/${collection.id}/pdf`, '_blank')}>
                                <FileText className="mr-2 h-4 w-4" /> Download PDF
                            </Button>
                            {canManage && collection.status === 'draft' && (
                                <Button
                                    size="sm"
                                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                                    onClick={() => router.post(`/grocery/customer-collections/${collection.id}/post`)}
                                >
                                    <CheckCircle2 className="mr-2 h-4 w-4" /> Post Collection
                                </Button>
                            )}
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/customer-collections">Back</Link>
                            </Button>
                        </>
                    }
                />

                <ErpSectionCard title="Collection Summary">
                    <dl className="space-y-3 text-sm">
                        <div className="flex justify-between"><dt className="text-muted-foreground">Collection Date</dt><dd>{collection.collection_date}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Tender Received</dt><dd className="font-mono font-semibold">BDT {Number(collection.total_tender_amount).toLocaleString()}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Applied Advance</dt><dd className="font-mono">BDT {Number(collection.applied_advance_amount).toLocaleString()}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Allocated to Dues</dt><dd className="font-mono">BDT {Number(collection.allocated_due_amount).toLocaleString()}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Excess to Advance</dt><dd className="font-mono">BDT {Number(collection.excess_to_advance_amount).toLocaleString()}</dd></div>
                    </dl>
                </ErpSectionCard>
            </div>

            <CollectionReceiptModal
                open={receiptOpen}
                onOpenChange={setReceiptOpen}
                collectionId={collection.id}
                referenceNumber={collection.reference_number}
            />
        </AppLayout>
    );
}
