import { Head, Link, useForm } from '@inertiajs/react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    suppliers: { id: number; name: string; supplier_code: string }[];
    nextReference: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Supplier Opening Balance', href: '/grocery/supplier-opening-balances' },
    { title: 'New', href: '/grocery/supplier-opening-balances/create' },
];

export default function SupplierOpeningBalanceCreate({ suppliers, nextReference }: Props) {
    const { data, setData, post, processing } = useForm({
        supplier_id: suppliers[0]?.id ? String(suppliers[0].id) : '',
        opening_date: new Date().toISOString().slice(0, 10),
        entry_mode: 'summary',
        payable_total: '0',
        advance_total: '0',
        previous_account_reference: '',
        notes: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/supplier-opening-balances');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Supplier Opening Balance" />

            <form onSubmit={submit} className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">New Supplier Opening Balance</h1>
                        <p className="text-sm text-muted-foreground">Reference preview: {nextReference}</p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" type="button" asChild>
                            <Link href="/grocery/supplier-opening-balances">Cancel</Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            Save Draft
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Opening Balance Details</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label>Supplier</Label>
                            <Select value={data.supplier_id} onValueChange={(v) => setData('supplier_id', v)}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select supplier" />
                                </SelectTrigger>
                                <SelectContent>
                                    {suppliers.map((s) => (
                                        <SelectItem key={s.id} value={String(s.id)}>
                                            {s.name} ({s.supplier_code})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label>Opening Date</Label>
                            <Input type="date" value={data.opening_date} onChange={(e) => setData('opening_date', e.target.value)} />
                        </div>
                        <div>
                            <Label>Opening Payable (BDT)</Label>
                            <Input type="number" step="0.01" min="0" value={data.payable_total} onChange={(e) => setData('payable_total', e.target.value)} />
                        </div>
                        <div>
                            <Label>Opening Advance (BDT)</Label>
                            <Input type="number" step="0.01" min="0" value={data.advance_total} onChange={(e) => setData('advance_total', e.target.value)} />
                        </div>
                        <div>
                            <Label>Previous Account Reference (Optional)</Label>
                            <Input value={data.previous_account_reference} onChange={(e) => setData('previous_account_reference', e.target.value)} />
                        </div>
                        <div>
                            <Label>Notes (Optional)</Label>
                            <Input value={data.notes} onChange={(e) => setData('notes', e.target.value)} />
                        </div>
                    </CardContent>
                </Card>
            </form>
        </AppLayout>
    );
}
