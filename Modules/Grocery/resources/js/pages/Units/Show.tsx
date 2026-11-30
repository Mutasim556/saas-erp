import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Edit, Scale } from 'lucide-react';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import type { UnitTypeOption } from '../../components/Units/UnitForm';

interface UnitRecord {
    id: number;
    name: string;
    name_bn: string | null;
    short_name: string;
    short_name_bn: string | null;
    code: string;
    unit_type: string;
    allow_decimal: boolean;
    decimal_precision: number;
    is_base_unit: boolean;
    description: string | null;
    color: string | null;
    status: string;
    sort_order: number;
}

interface Props {
    unit: UnitRecord;
    unitTypes: UnitTypeOption[];
    can: {
        update: boolean;
        delete: boolean;
    };
}

export default function ShowUnit({ unit, unitTypes, can }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Units', href: '/grocery/units' },
        { title: unit.name, href: `/grocery/units/${unit.id}` },
    ];

    const typeInfo = unitTypes.find((t) => t.value === unit.unit_type);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={unit.name} />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Scale className="h-6 w-6" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                                    {unit.name}
                                </h1>
                                <Badge variant="secondary">{unit.short_name}</Badge>
                                {unit.is_base_unit && (
                                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                        Base Unit
                                    </Badge>
                                )}
                            </div>
                            {unit.name_bn && (
                                <p className="text-sm text-muted-foreground">
                                    {unit.name_bn} {unit.short_name_bn ? `(${unit.short_name_bn})` : ''}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <StatusSwitch
                            status={unit.status}
                            url={`/grocery/units/${unit.id}/status`}
                            disabled={!can.update}
                            label={unit.name}
                        />
                        {can.update && (
                            <Button asChild size="sm">
                                <Link href={`/grocery/units/${unit.id}/edit`}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/units">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Unit Details</CardTitle>
                            <CardDescription>Core identification and classification</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Code</span>
                                <span className="font-mono font-medium">{unit.code}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Unit Type</span>
                                <span className="font-medium">
                                    {typeInfo ? `${typeInfo.label} (${typeInfo.label_bn})` : unit.unit_type}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Short Symbol</span>
                                <span className="font-medium">{unit.short_name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Sort Order</span>
                                <span className="font-medium">{unit.sort_order}</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Precision & Conversion Readiness</CardTitle>
                            <CardDescription>Quantity rules for POS and inventory</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Decimal Allowed</span>
                                <span className="font-medium">{unit.allow_decimal ? 'Yes' : 'No (Integer only)'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Decimal Precision</span>
                                <span className="font-medium">
                                    {unit.allow_decimal ? `${unit.decimal_precision} decimal places` : '0'}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Base Unit</span>
                                <span className="inline-flex items-center gap-1 font-medium">
                                    {unit.is_base_unit ? (
                                        <>
                                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                            Primary Base Unit
                                        </>
                                    ) : (
                                        'Derived / Standard Unit'
                                    )}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {unit.description && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Description</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground">{unit.description}</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
