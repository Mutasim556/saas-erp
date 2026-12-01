import { Head, router, useForm } from '@inertiajs/react';
import { Download, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface PolicyItem {
    id: number;
    name: string;
    pricing_method: string;
    cost_basis: string;
    markup_percentage: string | null;
    margin_percentage: string | null;
    fixed_profit_amount: string | null;
    rounding_method: string;
    status: string;
}

interface Props {
    policies: PolicyItem[];
    can: { create: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Pricing Policies', href: '/grocery/pricing-policies' },
];

export default function PricingPolicies({ policies, can }: Props) {
    const { data, setData, post, processing, reset } = useForm({
        name: '',
        pricing_method: 'markup_percentage',
        markup_percentage: '20',
        margin_percentage: '',
        fixed_profit_amount: '',
        rounding_method: 'nearest_taka',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/pricing-policies', { onSuccess: () => reset() });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pricing Policies" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Pricing Policies</h1>
                        <p className="text-sm text-muted-foreground">
                            Reusable retail and wholesale markup, margin, and fixed-profit policies.
                        </p>
                    </div>
                    {can.create && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.post('/grocery/pricing-policies/seed', {}, { preserveScroll: true })}
                        >
                            <Download className="mr-1.5 h-4 w-4" />
                            Seed Demo Policies
                        </Button>
                    )}
                </div>

                {can.create && (
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Add Pricing Policy</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-4">
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Policy name"
                                    required
                                />
                                <Select value={data.pricing_method} onValueChange={(v) => setData('pricing_method', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="manual">Manual</SelectItem>
                                        <SelectItem value="markup_percentage">Markup %</SelectItem>
                                        <SelectItem value="target_margin">Target Margin %</SelectItem>
                                        <SelectItem value="fixed_profit">Fixed Profit (BDT)</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input
                                    value={
                                        data.pricing_method === 'target_margin'
                                            ? data.margin_percentage
                                            : data.pricing_method === 'fixed_profit'
                                              ? data.fixed_profit_amount
                                              : data.markup_percentage
                                    }
                                    onChange={(e) => {
                                        if (data.pricing_method === 'target_margin') setData('margin_percentage', e.target.value);
                                        else if (data.pricing_method === 'fixed_profit') setData('fixed_profit_amount', e.target.value);
                                        else setData('markup_percentage', e.target.value);
                                    }}
                                    placeholder="Value"
                                />
                                <Button type="submit" disabled={processing}>
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Add Policy
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {policies.map((p) => (
                        <Card key={p.id}>
                            <CardContent className="space-y-2 p-4">
                                <div className="font-semibold">{p.name}</div>
                                <div className="flex flex-wrap gap-1.5">
                                    <Badge variant="outline">{p.pricing_method}</Badge>
                                    <Badge variant="secondary">{p.rounding_method}</Badge>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
