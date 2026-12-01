import { Head, Link, useForm } from '@inertiajs/react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Products', href: '/grocery/products' },
    { title: 'Import & Export', href: '/grocery/products/import' },
];

export default function ProductImportPage() {
    const { data, setData, post, processing, errors } = useForm<{
        file: File | null;
        import_mode: string;
    }>({
        file: null,
        import_mode: 'create_only',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/products/import/execute', { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Import & Export Products" />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <FileSpreadsheet className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">Product Import & Export</h1>
                            <p className="text-sm text-muted-foreground">
                                Import or export products in XLSX or UTF-8 CSV format.
                            </p>
                        </div>
                    </div>

                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery/products/import-history">Import History</Link>
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Download Templates</CardTitle>
                            <CardDescription>Blank templates with required column headers.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/products/import-template?format=xlsx">
                                    <Download className="mr-1.5 h-4 w-4" />
                                    XLSX Template
                                </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/products/import-template?format=csv">
                                    <Download className="mr-1.5 h-4 w-4" />
                                    CSV Template
                                </a>
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Export Catalog</CardTitle>
                            <CardDescription>Download your current business product catalog.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/products/export?format=xlsx">
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Export XLSX
                                </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/products/export?format=csv">
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Upload & Import</CardTitle>
                        <CardDescription>
                            Purchase cost and opening stock columns are rejected; those belong to purchase/inventory transactions.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Spreadsheet File (XLSX or CSV, max 5MB) *</Label>
                                    <Input
                                        type="file"
                                        accept=".xlsx,.csv,.txt"
                                        onChange={(e) => setData('file', e.target.files?.[0] ?? null)}
                                        required
                                    />
                                    {errors.file && <p className="text-xs text-destructive">{errors.file}</p>}
                                </div>

                                <div className="space-y-2">
                                    <Label>Import Mode *</Label>
                                    <Select value={data.import_mode} onValueChange={(v) => setData('import_mode', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="create_only">Create Only (Skip existing)</SelectItem>
                                            <SelectItem value="update_only">Update Only</SelectItem>
                                            <SelectItem value="create_and_update">Create & Update</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <Button type="submit" disabled={processing}>
                                <Upload className="mr-1.5 h-4 w-4" />
                                {processing ? 'Importing...' : 'Run Import'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
