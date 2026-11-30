import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowLeftRight, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface UnitOption {
    id: number;
    name: string;
    short_name: string;
    unit_type: string;
}

interface Props {
    units: UnitOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Unit Conversions', href: '/grocery/unit-conversions' },
    { title: 'Create', href: '/grocery/unit-conversions/create' },
];

export default function CreateUnitConversion({ units }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        from_unit_id: '',
        to_unit_id: '',
        numerator: '1',
        denominator: '1',
        description: '',
        status: 'active',
    });

    const selectedFrom = units.find((u) => String(u.id) === data.from_unit_id);
    const compatibleTargets = selectedFrom
        ? units.filter((u) => u.unit_type === selectedFrom.unit_type && u.id !== selectedFrom.id)
        : units;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/unit-conversions');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Unit Conversion" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                        <ArrowLeftRight className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Create Custom Conversion</h1>
                        <p className="text-sm text-muted-foreground">
                            Define an exact mathematical conversion between two compatible units.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Conversion Relationship</CardTitle>
                            <CardDescription>
                                Reverse conversions are calculated automatically without duplicate records.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Source Unit *</Label>
                                <Select
                                    value={data.from_unit_id}
                                    onValueChange={(v) => {
                                        setData('from_unit_id', v);
                                        setData('to_unit_id', '');
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select source unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {units.map((u) => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} ({u.short_name}) — {u.unit_type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.from_unit_id && <p className="text-xs text-destructive">{errors.from_unit_id}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Destination Unit *</Label>
                                <Select value={data.to_unit_id} onValueChange={(v) => setData('to_unit_id', v)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select destination unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {compatibleTargets.map((u) => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} ({u.short_name})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.to_unit_id && <p className="text-xs text-destructive">{errors.to_unit_id}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Numerator *</Label>
                                <Input
                                    value={data.numerator}
                                    onChange={(e) => setData('numerator', e.target.value)}
                                    required
                                />
                                {errors.numerator && <p className="text-xs text-destructive">{errors.numerator}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Denominator</Label>
                                <Input
                                    value={data.denominator}
                                    onChange={(e) => setData('denominator', e.target.value)}
                                />
                                {errors.denominator && <p className="text-xs text-destructive">{errors.denominator}</p>}
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-3">
                        <Button type="button" variant="outline" asChild>
                            <Link href="/grocery/unit-conversions">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : 'Create Conversion'}
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
