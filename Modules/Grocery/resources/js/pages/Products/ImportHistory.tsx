import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    batches: {
        data: Array<{
            id: number;
            original_filename: string;
            import_mode: string;
            status: string;
            total_rows: number;
            created_rows: number;
            updated_rows: number;
            skipped_rows: number;
            failed_rows: number;
            uploader?: { name: string };
        }>;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Products', href: '/grocery/products' },
    { title: 'Import History', href: '/grocery/products/import-history' },
];

export default function ProductImportHistory({ batches }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Product Import History" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Product Import History</h1>
                        <p className="text-sm text-muted-foreground">
                            Audit log of spreadsheet imports for your business.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery/products/import">
                            <ArrowLeft className="mr-1.5 h-4 w-4" />
                            Back to Import
                        </Link>
                    </Button>
                </div>

                <Card className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">File</th>
                                <th className="px-4 py-3 font-medium">Mode</th>
                                <th className="px-4 py-3 font-medium">Status</th>
                                <th className="px-4 py-3 font-medium">Created</th>
                                <th className="px-4 py-3 font-medium">Updated</th>
                                <th className="px-4 py-3 font-medium">Skipped</th>
                                <th className="px-4 py-3 font-medium">Failed</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {batches.data.map((b) => (
                                <tr key={b.id}>
                                    <td className="px-4 py-3 font-medium">{b.original_filename}</td>
                                    <td className="px-4 py-3 capitalize">{b.import_mode.replace(/_/g, ' ')}</td>
                                    <td className="px-4 py-3">
                                        <Badge variant="outline" className="capitalize">{b.status.replace(/_/g, ' ')}</Badge>
                                    </td>
                                    <td className="px-4 py-3">{b.created_rows}</td>
                                    <td className="px-4 py-3">{b.updated_rows}</td>
                                    <td className="px-4 py-3">{b.skipped_rows}</td>
                                    <td className="px-4 py-3">{b.failed_rows}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </AppLayout>
    );
}
