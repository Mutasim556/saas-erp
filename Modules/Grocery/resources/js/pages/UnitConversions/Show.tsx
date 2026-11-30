import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowLeftRight, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    conversion: {
        id: number;
        numerator: string;
        denominator: string;
        conversion_type: string;
        is_system_defined: boolean;
        description: string | null;
        status: string;
        from_unit?: { name: string; short_name: string; unit_type: string };
        to_unit?: { name: string; short_name: string; unit_type: string };
    };
}

export default function ShowUnitConversion({ conversion }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Unit Conversions', href: '/grocery/unit-conversions' },
        { title: `${conversion.from_unit?.short_name} → ${conversion.to_unit?.short_name}`, href: `/grocery/unit-conversions/${conversion.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Conversion Details" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <ArrowLeftRight className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">
                                1 {conversion.from_unit?.short_name} = {conversion.numerator}
                                {Number(conversion.denominator) !== 1 ? `/${conversion.denominator}` : ''}{' '}
                                {conversion.to_unit?.short_name}
                            </h1>
                            <div className="mt-1 flex items-center gap-2">
                                <Badge variant="outline" className="capitalize">{conversion.conversion_type}</Badge>
                                {conversion.is_system_defined && (
                                    <Badge className="bg-amber-500/15 text-amber-700">
                                        <Lock className="mr-1 h-3 w-3" />
                                        Protected Standard
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>

                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery/unit-conversions">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back
                        </Link>
                    </Button>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Source Unit</span>
                            <span className="font-medium">{conversion.from_unit?.name} ({conversion.from_unit?.short_name})</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Destination Unit</span>
                            <span className="font-medium">{conversion.to_unit?.name} ({conversion.to_unit?.short_name})</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Exact Ratio</span>
                            <span className="font-mono">{conversion.numerator} / {conversion.denominator}</span>
                        </div>
                        {conversion.description && (
                            <div className="pt-2 text-muted-foreground">{conversion.description}</div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
