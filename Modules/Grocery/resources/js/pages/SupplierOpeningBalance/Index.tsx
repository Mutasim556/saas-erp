import { Head, Link } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Download, FileText, Plus } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    documents: { data: any[]; total: number };
    stats: { posted_payable: string; posted_advance: string; posted_count: number; draft_count: number };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Suppliers', href: '/grocery/suppliers' },
    { title: 'Supplier Opening Balance', href: '/grocery/supplier-opening-balances' },
];

export default function SupplierOpeningBalanceIndex({ documents, stats }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Supplier Opening Balance" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Supplier Opening Balances</h1>
                        <p className="text-sm text-muted-foreground">
                            Record initial supplier payables, advances, and confirmed zero opening positions (BDT).
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a href="/grocery/supplier-opening-balances/export">
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button asChild>
                            <Link href="/grocery/supplier-opening-balances/create">
                                <Plus className="mr-2 h-4 w-4" />
                                New Opening Balance
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Posted Payables</CardTitle>
                            <ArrowUpRight className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{Number(stats.posted_payable).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Posted Advances</CardTitle>
                            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{Number(stats.posted_advance).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Posted Documents</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.posted_count}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
                            <FileText className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.draft_count}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Opening Balance Documents ({documents.total})</CardTitle>
                        <CardDescription>Click a document to review, post, reverse, or print</CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {documents.data.length === 0 ? (
                            <p className="py-10 text-center text-sm text-muted-foreground">No supplier opening balances yet.</p>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-3 py-2.5 font-medium">Reference</th>
                                        <th className="px-3 py-2.5 font-medium">Supplier</th>
                                        <th className="px-3 py-2.5 font-medium">Opening Date</th>
                                        <th className="px-3 py-2.5 text-right font-medium">Payable</th>
                                        <th className="px-3 py-2.5 text-right font-medium">Advance</th>
                                        <th className="px-3 py-2.5 text-right font-medium">Net (BDT)</th>
                                        <th className="px-3 py-2.5 font-medium">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {documents.data.map((d) => (
                                        <tr key={d.id} className="hover:bg-muted/40">
                                            <td className="px-3 py-2.5 font-medium">
                                                <Link href={`/grocery/supplier-opening-balances/${d.id}`} className="text-primary hover:underline">
                                                    {d.reference_number}
                                                </Link>
                                            </td>
                                            <td className="px-3 py-2.5">{d.supplier?.name ?? '—'}</td>
                                            <td className="px-3 py-2.5">{d.opening_date}</td>
                                            <td className="px-3 py-2.5 text-right text-rose-600">{Number(d.payable_total).toFixed(2)}</td>
                                            <td className="px-3 py-2.5 text-right text-emerald-600">{Number(d.advance_total).toFixed(2)}</td>
                                            <td className="px-3 py-2.5 text-right font-semibold">{Number(d.net_opening_balance).toFixed(2)}</td>
                                            <td className="px-3 py-2.5">
                                                <Badge variant="outline">{d.status}</Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
